# NutriPlate Log — Aluno #06

Diário fotográfico de refeições e calorias desenvolvido com React, Tailwind CSS, Capacitor e Supabase.

## Funcionalidades
- Cadastro e login com Supabase Auth.
- Captura de foto pela câmera ou seleção pela galeria.
- Captura de latitude e longitude com GPS.
- Upload da foto para o bucket `pratos-nutriciao`.
- Registro e histórico na tabela `refeicoes_diario`.
- Exclusão de registros do próprio usuário.
- Solicitação de notificação local de hidratação 30 minutos após salvar.

## 1. Instalar
Requer Node.js 20 ou superior e npm.

```bash
npm install
```

## 2. Configurar Supabase
1. Crie um projeto no Supabase.
2. Abra **Project Settings → API** e copie Project URL e anon/public key.
3. Copie `.env.example` para `.env`.
4. Preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
5. No SQL Editor, execute todo o arquivo `supabase/schema.sql`.
6. Em Authentication → URL Configuration, configure a URL do app conforme seu ambiente.

Nunca coloque `service_role` no frontend. Use somente a chave anon/public.

## 3. Rodar no navegador
```bash
npm run dev
```

A câmera, GPS e notificações devem ser testados em dispositivo ou ambiente compatível. No navegador, algumas funções nativas podem não funcionar como no APK.

## 4. Gerar Android localmente
```bash
npm run build
npx cap add android
npx cap sync android
npx cap open android
```

Para gerar APK debug pelo terminal:
```bash
cd android
./gradlew assembleDebug
```

No Windows PowerShell, use `.\gradlew.bat assembleDebug`.

## 5. GitHub Actions
O workflow `.github/workflows/android.yml` gera o APK a cada push em `main`/`master` ou manualmente. No GitHub, abra Actions, selecione o workflow e baixe o artefato `nutriplate-log-debug-apk`.

## Observações importantes
- O nome do bucket foi definido conforme o card: `pratos-nutriciao`.
- O código espera as colunas `user_id`, `descricao`, `local`, `latitude`, `longitude`, `foto_url` e `created_at` na tabela `refeicoes_diario`.
- O lembrete é agendado quando o app está instalado como aplicativo nativo. A permissão de notificações depende do Android.
- Este pacote é uma base inicial. Configure as credenciais, execute o SQL e teste no seu dispositivo antes de entregar.
