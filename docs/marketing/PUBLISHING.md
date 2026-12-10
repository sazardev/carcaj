# Carcaj · Plan de publicación

## Canales

| Canal | Pieza | Prioridad |
| --- | --- | --- |
| GitHub Releases | Nota de release + binarios | 1 |
| Web (`carcaj.sazardev.stream`) | OG image + hero | 1 |
| X / Twitter | Hilo de 6–7 posts | 2 |
| Mastodon | Post corto | 2 |
| LinkedIn | Post largo | 3 |
| Hacker News (Show HN) | Título + cuerpo | 3 |
| Reddit r/rust | Variante del Show HN | 4 |

## Semana de lanzamiento

1. **D-2:** congelar binarios, subir release, comprobar instaladores en Linux y
   Windows. Actualizar `og:image` y la portada.
2. **D-1:** revisar que cada enlace abre; preparar las capturas y el vídeo.
3. **D-0 (mañana):** publicar el anuncio en la web y el hilo en X/Mastodon.
4. **D-0 (tarde):** Show HN y LinkedIn. Responder a todos los comentarios.
5. **D+1:** r/rust y newsletter. Recopilar dudas recurrentes y convertirlas en
   FAQ.
6. **D+7:** retro: qué canal trajo descargas y qué texto funcionó.

## Checklist de cada pieza

- [ ] Enlace a `carcaj.sazardev.stream` y a GitHub.
- [ ] Versión correcta (`v0.4.0`), sin fechas viejas.
- [ ] Sin promesas de conectores que aún no existen (S3, Postgres, Iceberg…
      están en el roadmap: se dice "en camino", no "ya").
- [ ] Captura real del producto cuando se hable de la UI.
- [ ] Lenguaje no sexista y sin mayúsculas gritadas.
- [ ] Alt text descriptivo en cada imagen.

## Metadatos y SEO

- **OG title:** Carcaj · Muchas fuentes. Una interfaz. Velocidad de flecha.
- **OG description:** Análisis de datos local-first, multi-fuente y veloz.
  Archivos, discos y bases de datos sin mover los datos.
- **OG image:** `docs/marketing/banners/social-card.png` (1200×630).
- **Keywords:** Rust, Tauri, DuckDB, Apache Arrow, SQL, local-first,
  data analysis, open source.
- **Favicon:** `site/assets/carcaj.svg`.

## Kit de prensa

- Logo: `assets/carcaj-mark.svg` y `site/assets/carcaj-mark.svg`.
- Capturas: `site/assets/screens/*.png`.
- Banner y OG: `docs/marketing/banners/`.
- Vídeo: `docs/marketing/video/promo.mp4`.
- Boilerplate corto y largo: `docs/marketing/BRAND.md`.
- Copys listos: `docs/marketing/LAUNCH.md`.

## Reglas de la casa

- Nunca decir que los datos se suben a la nube: no es así.
- La IA es opcional y local (Ollama): no venderla como servicio en la nube.
- Precio: open source (MIT OR Apache-2.0); si hay descargas, son de GitHub
  Releases, no de una tienda.
- No publicar capturas con rutas o datos personales reales.

## Métricas

- Descargas por sistema operativo (GitHub Releases).
- Visitas a la web y clics en "Descargar".
- Stars/forks/issues en la primera semana.
- Preguntas repetidas: señal de qué documentar o construir después.
