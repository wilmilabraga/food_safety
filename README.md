# Food Safety Experience

Versão otimizada do projeto, agora com frontend responsivo, quiz interativo, autenticação e persistência de resultados em MySQL.

## Tecnologias

- HTML5
- CSS3
- JavaScript no frontend
- Node.js + Express no backend
- MySQL para utilizadores e resultados
- JWT guardado em cookie `HttpOnly` para autenticação
- `bcryptjs` para hashing das palavras-passe

## Estrutura

```text
food-safety-project/
├── public/
│   ├── index.html
│   ├── style.css
│   ├── script.js
│   └── food-safety.svg
├── server.js
├── database.sql
├── package.json
├── .env.example
└── README.md
```

## 1. Criar a base de dados

No MySQL Workbench, phpMyAdmin ou terminal MySQL, executa o ficheiro:

```sql
database.sql
```

Isto cria a base de dados `food_safety` e as tabelas `users` e `quiz_results`.

## 2. Configurar as variáveis de ambiente

Copia `.env.example` para `.env` e altera os dados de acesso ao MySQL:

```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=a_tua_password
DB_NAME=food_safety
JWT_SECRET=uma-chave-longa-e-aleatoria-com-mais-de-32-caracteres
```

## 3. Instalar e executar

```bash
npm install
npm start
```

Depois abre:

```text
http://localhost:3000
```

## Funcionalidades implementadas

- Layout moderno e responsivo
- Modo claro/escuro com preferência guardada no navegador
- Quiz com quatro perguntas e pontuação
- Registo de utilizadores
- Login e logout
- Passwords guardadas com hash, nunca em texto simples
- Token de autenticação em cookie `HttpOnly`
- Rotas protegidas no backend
- Histórico dos últimos 20 resultados por utilizador
- Queries parametrizadas para reduzir risco de SQL injection
- Limitação de tentativas nas rotas de autenticação
- Cabeçalhos de segurança com Helmet

## Nota de segurança

Para produção, usa HTTPS, uma `JWT_SECRET` forte, credenciais próprias para o utilizador MySQL e configura backups. O projeto está preparado como base académica e deve ser revisto antes de ser publicado num ambiente real.
