# Atualização de honorários e recibos — 1.5.7

Implementada no projeto local em 30/11/2026. A versão publicada em
https://gestorziotocontabilidade.vercel.app/ ainda precisa receber a atualização.
Nenhum registro do Supabase oficial foi lido ou alterado durante os testes.

## Sincronização

Uma fila salva neste navegador registra as alterações realizadas neste aparelho.
Ela só retira uma alteração após a confirmação do banco. Se houver falha de rede,
a fila permanece para o próximo envio, inclusive após recarregar a página.
Downloads preservam edições pendentes e deixam de restaurar valores antigos
apenas porque o cache possuía um pagamento maior ou um registro ausente da nuvem.
Resposta inteiramente vazia é tratada como falha de consulta, preservando o cache.
Coleções vazias em uma resposta válida refletem exclusões efetivas.

O cabeçalho mostra a situação real da gravação. Para conferir em outro aparelho,
espere a indicação **Salvo na nuvem**. A outra tela atualiza ao voltar ao sistema
ou na consulta periódica de 15 segundos, desde que não haja formulário em edição.
Sem conexão, os ajustes ficam pendentes neste aparelho.

O ambiente localhost continua isolado do Supabase oficial. Ele serve para testar
as alterações; compartilhar dados entre aparelhos exige a versão hospedada
conectada ao mesmo banco.

Se dois aparelhos alterarem o mesmo lançamento antes de receber as alterações um
do outro, prevalece a última gravação aceita pelo banco. Esta versão não adiciona
um fluxo de resolução de conflitos simultâneos.

## Recibos de 13º

Ao gerar o 13º, a primeira parcela entra no honorário de novembro e a segunda no de dezembro. Cada parcela tem descrição e valor próprios e segue o vencimento do mensal. Se o mensal ainda não existir, o sistema cria o lançamento mensal e inclui a parcela. Gerar novamente preserva as parcelas já cadastradas.

Parcelas antigas mantêm os vínculos com seus pagamentos. A impressão individual ou em lote reúne cada parcela antiga ao mensal da mesma empresa e competência quando ele existe.

## Preservação das alterações antigas

A fila não consegue reconstruir o histórico de alterações de versões anteriores.
Antes de atualizar o computador do escritório que contém os valores corretos,
exporte o backup JSON nesse navegador e preserve o arquivo. Não limpe os dados do
navegador. Valores antigos divergentes precisam ser conferidos contra esse backup
antes de uma recuperação; enviar todo um cache antigo pode sobrescrever ajustes
mais recentes feitos em outro aparelho.

## Segurança existente que precisa ser resolvida para produção

Ativos: dados de clientes, honorários, pagamentos e perfis. Um terceiro sem login
pode tentar consultar ou alterar as tabelas públicas; um cliente autenticado pode
tentar acessar registros de outra empresa. O limite de confiança deve ser o
servidor/banco, não os controles da tela. A integração usa o endereço HTTPS já
configurado e não adiciona credenciais privilegiadas.

O script `supabase/schema.sql` contém políticas `FOR ALL TO anon, authenticated`
com `USING (true)` e `WITH CHECK (true)` para `zgestor_registros` e `zgestor_config`.
Isso não garante isolamento pelo banco. O login atual é local, sem uma sessão
Supabase Auth verificada pelo servidor. Não basta trocar a política por
`auth.uid()` sem migrar a autenticação: isso bloquearia a integração atual.

Antes de considerar a versão pronta para controle financeiro em produção, verificar
as políticas efetivamente instaladas e corrigir o acesso com autenticação no
servidor, autorização por perfil/empresa e testes de isolamento no banco. Esta
correção de sincronização não altera as políticas e não resolve essa deficiência.
Criptografia em repouso, acesso aos backups e restauração do banco real também
não foram validados neste trabalho.

## Verificação

O candidato parte da versão oficial, sem incluir o Hub e o Cérebro IA que existem somente no ambiente de desenvolvimento.

Execute `npm.cmd test` no Windows. Este candidato de produção contém 21 testes novos em `tests/honorarios-sync.test.cjs`, com nuvem em memória,
navegadores isolados e dados fictícios. Cobre ajuste de valor, desconto, pagamentos
e estornos entre aparelhos, falha de rede, recarregamento, edição durante envio ou
download, exclusão recusada, restauração explícita, erro de armazenamento local,
recibo combinado, seleção em lote, parcelas, centavos e virada de ano.

O teste local não substitui a conferência com dois aparelhos após a publicação,
nem comprova as políticas e a disponibilidade do Supabase oficial.
