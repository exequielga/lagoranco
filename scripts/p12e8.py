"""P12E.8. Entorno HDR original de Lago Ranco 3D, sin imágenes externas."""
from pathlib import Path
import json
import struct
import zlib

import numpy as np

SIZE = 128
SCALE = .8
# Orientación solar de environment.ts. El disco directo se ilumina aparte.
az, el = np.deg2rad([294, 31])
sun = np.array([np.sin(az)*np.cos(el), np.sin(el), np.cos(az)*np.cos(el)])


def sky(n):
    x, y, z = n.T
    h = y.clip(0, 1)
    glow = (n*sun).sum(1).clip(0, 1)
    cloud = (.5 + .21*np.sin(17*x+6*z+3*np.cos(12*y))
             + .16*np.cos(23*z-7*x) + .08*np.sin(62*y+12*z))
    cover = np.clip((cloud-.41)*2.4, 0, 1)*np.minimum(1, h*7)
    air = [.81, .883, .924] + np.outer(1-np.exp(-3.2*h), [-.675, -.478, -.242])
    air += np.outer(.31*glow**9+2.8*glow**130, [1, .79, .49])
    air += cover[:, None]*([1.05, 1.06, 1.08]-air)*.75
    ground = [.095, .123, .108] + np.outer(np.exp(8*y.clip(-1, 0)), [.17, .21, .26])
    return ground + ((y+.07)/.08).clip(0, 1)[:, None]*(air-ground)


def irradiance():
    # Proyección sobre la esfera con núcleo coseno/pi y polinomio de orden 2.
    i = np.arange(32768)+.5
    y = 1-2*i/i.size
    r = np.sqrt(1-y*y)
    x, z = r*np.cos(i*2.39996323), r*np.sin(i*2.39996323)
    rgb = sky(np.c_[x, y, z])
    avg = rgb.mean(0)
    result = {}
    for key, a in zip('xyz', (x, y, z)):
        result[key] = (2*(a @ rgb)/i.size).tolist()
        result[key*2] = (avg + 15/8*((a*a-1/3) @ rgb)/i.size).tolist()
    for key, a in zip(('xy', 'yz', 'zx'), (x*y, y*z, z*x)):
        result[key] = (15/4*(a @ rgb)/i.size).tolist()
    return result


def prefilter(n, level):
    if not level:
        return sky(n)
    # V=N, semivectores GGX muestreados con secuencia Hammersley.
    alpha = min(1, 2**(level/SCALE)/SIZE)
    count = min(1024, 32*2**level)
    tangent = np.cross(n, np.where(abs(n[:, 1:2]) < .99, [0, 1, 0], [1, 0, 0]))
    tangent /= np.linalg.norm(tangent, axis=1)[:, None]
    bitangent = np.cross(n, tangent)
    total, weight = np.zeros_like(n), 0.
    for i in range(count):
        v = (int(f'{i:010b}'[::-1], 2)+.5)/1024
        phi = 2*np.pi*i/count
        cosine = 2*(1-v)/(1+(alpha**2-1)*v)-1
        if cosine <= 0:
            continue
        direction = (n*cosine + np.sqrt(1-cosine*cosine) *
                     (tangent*np.cos(phi)+bitangent*np.sin(phi)))
        total += sky(direction)*cosine
        weight += cosine
    return total/weight


def png(rgb, size):
    def chunk(tag, data):
        return struct.pack('>I', len(data))+tag+data+struct.pack('>I', zlib.crc32(tag+data))
    d = np.floor(255/rgb.max(1)).clip(1, 255)
    color = (rgb*d[:, None]/255)**(1/2.2)
    pixels = np.rint(np.c_[color*255, d]).astype('uint8').reshape(size, -1)
    data = b''.join(b'\0'+row.tobytes() for row in pixels[::-1])
    return (bytes.fromhex('89504e470d0a1a0a')+
            chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0))+
            chunk(b'IDAT', zlib.compress(data, 9))+chunk(b'IEND', b''))


def build():
    data, mips = bytearray(), []
    for level in range(SIZE.bit_length()):
        size = SIZE >> level
        q = (np.arange(size)+.5)*2/size-1
        u, v = (a.ravel() for a in np.meshgrid(q, q))
        w = np.ones_like(u)
        for face in [(w,-v,-u), (-w,-v,u), (u,w,v), (u,-w,-v), (u,-v,w), (-u,-v,-w)]:
            n = np.column_stack(face)/np.sqrt(1+u*u+v*v)[:, None]
            block = png(prefilter(n, level), size)
            mips.append(dict(position=len(data), length=len(block)))
            data.extend(block)
    header = dict(version=2, width=SIZE, imageType='image/png', irradiance=irradiance(),
                  specular=dict(mipmaps=mips, lodGenerationScale=SCALE))
    dest = Path(__file__).resolve().parents[1]/'runtime'/'tarde.env'
    dest.write_bytes(bytes.fromhex('86168796f6d69636')+json.dumps(header).encode()+b'\0'+data)


if __name__ == '__main__':
    build()
