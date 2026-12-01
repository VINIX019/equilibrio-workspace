# Equilíbrio como aplicativo no PC (Windows)

O Equilíbrio abre em **janela própria**, sem abas nem barra de endereço, com ícone na Área de Trabalho e no
Menu Iniciar. Ele usa a versão publicada (`https://equilibrio-workspace.vercel.app`), então:
- atualiza sozinho quando o site é republicado;
- funciona offline depois da primeira abertura;
- o login do Google Agenda funciona normalmente.

## Instalar
Dê dois cliques em **`instalar-no-pc.bat`** (na pasta do projeto).
Ele cria o atalho **Equilíbrio** na Área de Trabalho e no Menu Iniciar (usa o Chrome; se não houver, o Edge).

Dica: abra o app, clique com o botão direito no ícone da barra de tarefas → **Fixar na barra de tarefas**.

## Remover
```powershell
.\instalar-no-pc.bat /remover
```
Isso apaga só os atalhos. Seus dados continuam guardados no navegador.

## Alternativa: instalação oficial do navegador
No Chrome ou Edge, abra o site e clique no ícone **Instalar** (⊕) na barra de endereço
(ou menu ⋮ → **Transmitir, salvar e compartilhar → Instalar página como app**). O resultado é equivalente.

## Onde ficam os dados
- Os dados ficam no perfil do Chrome do Windows, ligados ao endereço do site.
- O app do PC e o `npm run dev` (`localhost:5173`) têm dados **separados**, porque são endereços diferentes.
  Use o app instalado no dia a dia; o `localhost` serve só para desenvolver.
- Para levar dados entre aparelhos: **Configurações → Exportar backup / Importar backup**.
- Não limpe "cookies e dados de sites" do Chrome para esse endereço, ou os dados serão apagados — faça backups.
