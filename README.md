# ZambStore — Loja de Apps & Launcher Multiplataforma (.EXE e .APK)

Plataforma completa de distribuição de aplicativos estilo Google Play Store / Steam / Itch.io em monorepo, compartilhando um único catálogo validado por Zod entre:

1. **Vitrine Web + Painel Admin (`apps/store-ui`):** React 19, TypeScript, Vite, Tailwind CSS, Lucide Icons e suporte a SPA routing (`public/_redirects`).
2. **Launcher Desktop Windows (`apps/desktop-launcher`):** Tauri v2 (Rust) com streaming de download, verificação SHA-256, extração/instalação local em `%LOCALAPPDATA%\ZambStore\`, registro `installed.json`, detecção de updates e execução desacoplada.
3. **App Instalador Android (`apps/android-launcher`):** Capacitor + plugin nativo Kotlin (`ApkInstallerPlugin`) com `FileProvider`, `REQUEST_INSTALL_PACKAGES` e consulta via `PackageManager`.
4. **Storage Worker + R2 (`apps/storage-worker`):** Cloudflare Worker com streaming `Range`, `X-Content-SHA256`, upload multipart protegido por `ADMIN_API_TOKEN`, validação Zod de catálogo e CORS restrito.

---

## 1. Como Rodar Localmente (Vitrine Web + Admin)

1. Copie o arquivo de ambiente:
   ```bash
   cp .env.example .env
   ```
2. Instale as dependências do monorepo:
   ```bash
   npm install
   ```
3. Inicie a vitrine em modo `mock` (padrão):
   ```bash
   npm run dev:web
   ```
4. Acesse `http://localhost:5173`. Para testar o painel `/admin`, clique em **Admin** na sidebar e use a senha definida em `VITE_ADMIN_PASSWORD` (padrão demo: `admin123`).

---

## 2. Como Empacotar o Launcher Windows (`.exe`)

### Pré-requisitos
- Rust e Cargo instalados (`rustc --version`).
- Microsoft Edge WebView2 (já presente no Windows 10/11).

### Desenvolvimento e Build
```bash
# Rodar o Launcher em modo desenvolvimento
npm run dev:desktop

# Gerar o instalador NSIS (.exe) final
npm run build:desktop
```
O executável/instalador gerado ficará em:
`apps/desktop-launcher/src-tauri/target/release/bundle/nsis/`

Os aplicativos instalados pelo Launcher ficam isolados em:
`%LOCALAPPDATA%\ZambStore\apps\<app_id>\` com registro em `%LOCALAPPDATA%\ZambStore\installed.json`.

---

## 3. Como Gerar e Assinar o `.apk` do App Android

### Pré-requisitos
- Android Studio / Android SDK (`ANDROID_HOME` configurado) e JDK 17+.

### Sincronizar a UI React com o Projeto Android
```bash
npm run sync --workspace=android-launcher
```

### Gerar Keystore (Faça apenas uma vez e guarde com segurança!)
> **Importante:** Para que futuras atualizações do seu app Android instalem por cima da versão anterior sem exigir desinstalação, **use sempre a mesma keystore**.

```bash
keytool -genkey -v -keystore zambstore-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias zambstore
```

### Compilar e Assinar o APK Release
1. Abra `apps/android-launcher/android` no Android Studio (ou rode `./gradlew assembleRelease` dentro dessa pasta).
2. Configure o bloco `signingConfigs` no `app/build.gradle` apontando para `zambstore-release.jks` ou assine via `Build > Generate Signed Bundle / APK` no Android Studio.
3. O APK final será gerado em `apps/android-launcher/android/app/build/outputs/apk/release/`.

---

## 4. Como Conectar a Fontes Reais

### Opção A: GitHub Releases (`VITE_DATA_MODE=github`)
1. Suba seus binários (`.zip`, `.exe`, `.apk`) em uma **Release** do GitHub.
2. Use o painel `/admin` para cadastrar os apps (arrastando os arquivos para calcular SHA-256 e tamanho) e clique em **Baixar catalog.json**.
3. Publique o `catalog.json` no seu repositório (ou como asset de release) e configure no `.env`:
   ```env
   VITE_DATA_MODE=github
   VITE_GITHUB_CATALOG_URL=https://raw.githubusercontent.com/seu-usuario/seu-repo/main/data/catalog.json
   ```

### Opção B: Supabase + Cloudflare R2 (`VITE_DATA_MODE=cloud`)
1. No Supabase, crie a tabela do catálogo:
   ```sql
   create table if not exists store_catalog (
     id text primary key,
     payload jsonb not null,
     updated_at timestamptz not null default now()
   );
   ```
2. Configure autenticação de usuário Admin no Supabase Auth e políticas RLS permitindo leitura pública (`SELECT`) e escrita autenticada (`INSERT`/`UPDATE`).
3. Suba um Worker/API que receba `POST { key, contentType }` e retorne `{ uploadUrl, publicUrl }` pré-assinada para o bucket Cloudflare R2 / S3.
4. Preencha no `.env`:
   ```env
   VITE_DATA_MODE=cloud
   VITE_SUPABASE_URL=https://seu-projeto.supabase.co
   VITE_SUPABASE_ANON_KEY=sua-anon-key
   VITE_R2_PRESIGN_ENDPOINT=https://seu-worker.workers.dev/api/presign
   VITE_R2_PUBLIC_BASE_URL=https://cdn.seudominio.com
   ```
