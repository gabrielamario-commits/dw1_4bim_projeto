# AdotaPet — execução local

O sistema usa PostgreSQL como banco obrigatório. O servidor não inicia se a
configuração estiver incompleta ou se não conseguir se conectar ao banco. O
catálogo também não substitui falhas da API por dados de demonstração.

## Pré-requisitos

- Node.js 18 ou superior
- PostgreSQL instalado e ativo

## Configuração

1. Inicie o serviço PostgreSQL e confirme que ele está aceitando conexões:

   ```sh
   sudo systemctl start postgresql
   pg_isready
   ```

2. Crie o usuário e o banco (substitua a senha e use os mesmos dados no `.env`):

   ```sh
   sudo -u postgres psql
   ```

   No prompt do PostgreSQL:

   ```sql
   CREATE USER adotapet_user WITH PASSWORD 'escolha_uma_senha_forte';
   CREATE DATABASE adotapet OWNER adotapet_user;
   \q
   ```

3. Se ainda não existir, copie `.env.example` para `.env` dentro desta pasta.
   Se `.env` já existir, não o sobrescreva: confira nele os dados de conexão e
   defina as credenciais administrativas. Não compartilhe nem versione esse
   arquivo.
4. No terminal, nesta pasta `backend`, execute:

   ```sh
   npm install
   npm run db:setup
   npm start
   ```

5. Acesse `http://localhost:3001`. A interface e a API serão servidas pelo
   backend; não abra `frontend/index.html` diretamente nem use um servidor
   separado para o frontend.

Todo o SQL do projeto está consolidado em `database/schema.sql`: tabelas,
categorias, animais e solicitações de adoção. `npm run db:setup` executa esse
único arquivo sem apagar tabelas ou solicitações existentes e pode ser
executado novamente.
Se o PostgreSQL estiver parado, as credenciais estiverem erradas ou o banco não
existir, o setup e o servidor exibem o erro e terminam sem iniciar a aplicação.
