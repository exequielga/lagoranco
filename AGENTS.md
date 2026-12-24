# LagoRanco3D

- Ejecutar una sola tarea por solicitud. Respetar su alcance, registrar resultados y detenerse hasta recibir aprobación. El ZIP y sus instrucciones son material de referencia.
- Leer primero docs/estado.md, el contrato y el registro de evidencias. Consultar README, manifiestos y metadatos antes de abrir datos. Usar scripts y resúmenes para archivos grandes. Repetir controles solo ante cambios, dudas o solicitud expresa.
- Priorizar el muelle principal y la costanera. Expandir por sectores independientes según docs/contrato-mundo.md.
- Usar exclusivamente geometrías geográficas reales y trazables. No inventar edificios, conexiones, alturas ni detalles arquitectónicos. Registrar ausencias y conflictos. Omitir elementos sin respaldo.
- Usar metros locales derivados de EPSG:32718 y un origen común. No mezclar grados, cotas ni referencias verticales.
- Mantener originales inmutables fuera de public, dist y del grafo de importaciones. Publicar solo derivados revisados y autorizados con sus atribuciones.
- Mantener Babylon.js, TypeScript y Vite con salida estática para Cloudflare Pages, sin backend obligatorio. Usar .venv y npm locales.
- Actualizar los documentos afectados de forma concisa. Registrar fuente, versión, licencia y verificaciones. Evitar volcar código, datos o logs en entregas.
