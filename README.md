# LagoRanco3D

Con Node indicado en .node-version, ejecutar npm ci y npm run dev. Validar con npm run typecheck, npm test y npm run build. Cloudflare Pages sirve dist.

## Distribución y atribuciones

Los modelos propios, código y materiales del proyecto se publican sin otorgar una licencia adicional. El [personaje de vinish.dev](runtime/player/LICENCIA.md) conserva CC BY 4.0.

Bases geográficas adaptadas (recorte, reproyección y coordenadas locales) bajo [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) y [Overture Maps Foundation y colaboradores](https://docs.overturemaps.org/attribution/). Ver [procedencia](docs/registro-evidencias.md).

Elevación recortada y malla derivada de [Copernicus DEM GLO-30](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM).

Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.

Las referencias fotográficas, mapas de contraste y originales privados no se distribuyen. Los vínculos locales a esos archivos solo funcionan en el entorno de autoría. La versión pública omite las geometrías MOP y DGA, por lo que el diagnóstico DGA queda vacío. El manifiesto conserva la trazabilidad histórica y el indicador de revisión del paquete original. Los scripts de regeneración requieren los insumos privados. Antes de versionar regeneraciones, filtrar agua, trazados y world-manifest con scripts/publicar.py como filtro clean obligatorio de Git.
