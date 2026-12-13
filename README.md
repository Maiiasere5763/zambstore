# ZambStore — Loja de Apps & Launcher Multiplataforma (.EXE e .APK)

Plataforma de distribuição de aplicativos em monorepo compartilhando um único catálogo validado por Zod entre:

1. **Vitrine Web + Painel Admin (`apps/store-ui`):** React 19, TypeScript, Vite, Tailwind CSS e Lucide Icons (publicada no GitHub Pages: https://maiiasere5763.github.io/zambstore/).
2. **Launcher Desktop Windows (`apps/desktop-launcher`):** Tauri v2 (Rust) com streaming de download, verificação SHA-256, extração/instalação local em `%LOCALAPPDATA%\ZambStore\`, registro `installed.json`, detecção de updates e execução desacoplada.
3. **App Instalador Android (`apps/android-launcher`):** Capacitor + plugin nativo Kotlin (`ApkInstallerPlugin`) com `FileProvider`, `REQUEST_INSTALL_PACKAGES` e consulta via `PackageManager`.

---

## 1. Como Rodar Localmente

```bash
cp .env.example .env
npm install
npm run dev:web
```

---

## 2. Como Empacotar o Launcher Windows (`.exe`)

```bash
npm run dev:desktop
npm run build:desktop
```
O instalador NSIS gerado fica em `apps/desktop-launcher/src-tauri/target/release/bundle/nsis/`.

---

## 3. Como Gerar e Assinar o `.apk` Android

```bash
npm run sync --workspace=android-launcher
keytool -genkey -v -keystore zambstore-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias zambstore
```
Abra `apps/android-launcher/android` no Android Studio e gere o APK assinado mantendo sempre a mesma keystore para updates.

---

## 4. Publicação de Releases via GitHub

1. Suba os binários (`.zip`, `.exe`, `.apk`) nas **Releases** do repositório `Maiiasere5763/zambstore` (ou do respectivo repositório do app).
2. Use o painel `/admin` para calcular SHA-256 via drag-and-drop e exportar o `catalog.json` atualizado.
3. Faça `git push` na branch `main` — o workflow `.github/workflows/deploy-pages.yml` publica automaticamente no GitHub Pages.
