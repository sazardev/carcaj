# Publicar una versión

El proyecto usa **SemVer** y una única fuente de verdad: el archivo `VERSION`.
`./scripts/version.sh` sincroniza los cuatro manifiestos (`Cargo.toml`,
`src-tauri/Cargo.toml`, `tauri.conf.json` y `package.json`) y el `CHANGELOG.md`.

## 1. Preparar la versión

```bash
./scripts/version.sh bump patch     # también minor, major o X.Y.Z
# Revisa CHANGELOG.md: la sección nueva recoge lo que estaba en Unreleased.
./scripts/version.sh check
cargo test --workspace --all-features
pnpm --dir apps/desktop check
git add -A
git commit -m "chore(release): 0.2.0"
git push origin main
```

## 2. Tag y release

```bash
git tag -a v0.2.0 -m "v0.2.0"
git push origin v0.2.0
```

El workflow `.github/workflows/release.yml`:

1. valida que `VERSION` coincide con el tag;
2. compila los instaladores en Linux, macOS y Windows;
3. crea un **release en borrador** con los artefactos y el `latest.json`
   que consume el updater.

Revisa el borrador, comprueba las notas (`./scripts/version.sh notes 0.2.0`) y
publícalo. El updater consulta:

```text
https://github.com/sazardev/carcaj/releases/latest/download/latest.json
```

Los usuarios reciben un aviso al arrancar y actualizan con un clic.

## 3. Claves del updater

- **Pública:** `apps/desktop/src-tauri/tauri.conf.json` (`plugins.updater.pubkey`).
- **Privada:** `~/.config/carcaj/updater.key` (generada localmente, **nunca** al
  repositorio). Haz copia de seguridad: si se pierde, las versiones instaladas
  no podrán volver a actualizarse.
- **GitHub Secrets** necesarios para el workflow:
  - `TAURI_SIGNING_PRIVATE_KEY`: contenido de la clave privada.
  - `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`: contraseña (vacía si no tiene).
- Para rotar la clave: publica una versión con la nueva clave pública y conserva
  la anterior hasta que todos hayan actualizado.

## 4. Notas

- El updater solo funciona en apps instaladas desde un bundle, no en
  `tauri dev`.
- Para un build local sin firma: `pnpm --dir apps/desktop tauri build --no-bundle`.
- `bundle.active` está activo y `createUpdaterArtifacts` genera los artefactos
  firmados.
- Si el updater no está disponible (offline, build sin firma o modo seed), la UI
  lo ignora en silencio.

## 5. Web

La landing vive en `site/` y se publica en dos sitios:

- **GitHub Pages**: workflow `.github/workflows/pages.yml` →
  https://sazardev.github.io/carcaj/
- **Cloudflare Workers**: `wrangler.jsonc` →
  https://carcaj.sazardev.workers.dev

Despliegue manual en Cloudflare:

```bash
npx --yes wrangler@4.152.0 deploy
```

Para usar un dominio propio, añade la ruta en `wrangler.jsonc` (hay un ejemplo
comentado) o configúrala en el dashboard de Cloudflare. `sazardev.stream` está
ocupado por el portfolio, así que lo natural es un subdominio como
`carcaj.sazardev.stream`.
