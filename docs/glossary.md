# Glossário (PT → EN)

Vocabulário do negócio do Lumina. Cada conceito tem **um** termo em inglês, usado igual no domínio, nas tabelas, nas procedures tRPC, nas rotas, nos erros e nos testes. Termo novo entra aqui no mesmo commit que o introduz no código.

## Identidade (`src/server/modules/identity`)

| Português | English | Significado |
|---|---|---|
| usuário | user | Pessoa com acesso ao Lumina. Entra com e-mail e senha. |
| e-mail | email | Endereço do usuário, sempre em minúsculas e sem espaços nas pontas. Identifica a conta. |
| senha | password | Segredo do usuário. O Lumina guarda só o hash (`password hash`). |
| política de senha | password policy | Tamanho aceito para uma senha nova: de 8 a 72 caracteres. |
| redefinição de senha | password reset | Pedido pendente para trocar uma senha esquecida. Cada usuário tem no máximo um; pedir outro substitui o anterior. |
| token de redefinição de senha | password reset token | Segredo de uso único enviado por e-mail, que prova que quem conclui a redefinição recebeu o e-mail. O Lumina guarda só o hash (`token hash`). |
| solicitar redefinição de senha | request password reset | Gerar o token e enviá-lo por e-mail ao usuário. A resposta é a mesma, exista ou não uma conta com o e-mail informado. |
| concluir redefinição de senha | complete password reset | Trocar a senha usando o token. Consome o token. |
| desistir da redefinição de senha | withdraw password reset | Descartar a redefinição pendente, por exemplo quando o e-mail não pôde ser enviado. |
| validade da redefinição | password reset validity | Tempo em que o token pode ser usado: 60 minutos a partir do pedido. |
| intervalo entre pedidos | password reset cooldown | Tempo mínimo entre dois pedidos de redefinição do mesmo usuário: 60 segundos. |
| e-mail de redefinição de senha | password reset email | Mensagem que leva o link de redefinição de senha ao usuário. |
| link de redefinição de senha | password reset link | Endereço da tela de conclusão com o token. Para de funcionar quando o token é usado, substituído ou expira. |
