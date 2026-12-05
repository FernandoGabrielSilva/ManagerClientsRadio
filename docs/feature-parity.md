# Feature Parity — ManagerClientsRadio

Documento de referência para garantir que módulos com funcionalidades semelhantes ofereçam a mesma experiência.

## Módulos e funcionalidades

| Módulo | Rota | Lista | Busca | Filtros | Ordenação | Paginação | Seleção | Ações em massa | Visões | Criar | Editar | Detalhe | Import | Export |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Clientes | `/clients` | sim | sim | situação comercial, responsável | sim | 30 | sim (checkbox + long-press) | arquivar, excluir | ativos/arquivados | página + dialog | dialog | sim | sim | Excel + PDF |
| Contratos | `/contracts` | sim | sim | tipo, status | sim | 30 | sim (checkbox + long-press) | arquivar, excluir | ativos/arquivados | dialog | dialog | sim | sim | Excel + PDF |
| Lembretes | `/reminders` | sim | sim | tipo, status | sim | 30 | sim (checkbox + long-press) | concluir/reabrir, arquivar, excluir | ativos/arquivados | dialog | dialog | não | não | não |
| Lixeira | `/trash` | sim | sim | tipo | não | 30 | sim (checkbox) | restaurar, excluir definitivo | clientes/contratos/lembretes | — | — | — | — | — |
| Planilha | `/spreadsheet` | visão geral | — | — | — | — | — | — | — | — | — | — | sim | sim |
| Notificações | `/notifications` | feed | — | — | — | — | — | marcar lida/todas | — | — | — | — | — | — |
| Dashboard | `/dashboard` | cards/listas | — | — | — | — | — | — | — | — | — | — | — | — |
| Configurações | `/settings` | — | — | — | — | — | — | — | abas internas (`?tab=`) | — | sim | — | — | — |
| Raysse Bot | `/assistant` | chat | — | — | — | — | — | — | — | — | — | — | — | — |

## Funcionalidades por módulo

### Dashboard (`/dashboard`)
- Stats: visitas hoje, vídeo hoje, contato atrasado, pagamentos pendentes, clientes ativos.
- Calendário mensal + agenda do dia alimentados pelos mesmos eventos persistidos dos clientes; âncora `#calendario` para o atalho `/calendar`. A agenda do dia tem rolagem própria dentro do card.
- Ações pendentes (último contato, próximo contato, próxima ação, vídeos, contatos atrasados e mudança de anúncio) derivadas dos eventos de hoje, incluindo eventos personalizados sem cliente (link alternativo para `/reminders`); lista rolável dentro do card.
- Lembretes recentes ao lado dos vencimentos mensais dos contratos, ambos em listas roláveis dentro de cards de altura fixa. A seção **Contratos** exibe somente os pagamentos mensais pendentes, com seletor de janela em dias (5, 10, 15, 30, 60 ou 90; padrão 30), sem duplicar os vencimentos finais dos contratos. Cada item mostra os dias restantes (`Faltam X dias`, `Vence hoje` ou `Atrasado há X dias`).
- Exclusão de evento personalizado e de lembrete com `AlertDialog`; eventos automáticos dos clientes não são excluíveis manualmente. Soft delete de lembrete é descrito como tal (pode ser restaurado na lixeira).

### Clientes (`/clients`, `/clients/new`, `/clients/[id]`)
- Coluna **Status** (badge): Em andamento, Pendente, Atrasado, Concluído.
- Coluna **Conclusão**: ícone sempre visível para marcar/reabrir cliente como Concluído (`updateClientStatusAction`).
- Coluna **Editar**: botão de lápis para edição.
- Lista com busca, filtros, sort, paginação, seleção em massa; estado persistido na URL (`?q=&status=&vendor=&sort=&page=&pageSize=`).
- Visões ativos/arquivados via `ViewTabs` compartilhado, com `aria-current`.
- Arquivar, mover para a lixeira (soft delete), restaurar, excluir permanentemente (somente `/trash`).
- Busca por rótulos visíveis (nome fantasia, CNPJ, responsável, próxima ação, status resolvido) com normalização de acentos.
- Exportar Excel/PDF; importar planilha completa (clientes/contratos/agenda a partir do dashboard).
- Criar (página e dialog), editar (dialog).
- Detalhe: avatar, dados, ações de contato/vídeo/anúncio, histórico de contato.
- Formulário completo com seções e máscaras; frequência do vídeo (`Semanal`/`Mensal`), com dias da semana quando semanal e dia do mês (1–31) quando mensal.
- Lista exibe `Mensal · dia X` ou os dias semanais na coluna `Vídeo`; planilha exporta/importa `Frequência Vídeo`, `Dias Vídeo` e `Dia Vídeo Mensal`.

### Contratos (`/contracts`, `/contracts/[id]`)
- Lista com busca, filtros, sort, paginação, seleção em massa; estado persistido na URL.
- Visões ativos/arquivados via `ViewTabs` compartilhado.
- Arquivar, mover para a lixeira, restaurar, excluir permanentemente (somente `/trash`).
- Busca usa o status calculado (`contractStatus`), programa e observações, não o status persistido cru.
- Coluna **Dias (pagamento)** exibe quantos dias faltam para o próximo `ContractPayment` pendente (não para o término do contrato).
- Coluna **Status** reflete o pagamento mensal: `No prazo`, `Dia do pagamento`, `Atrasado`, `Pago com atraso`, `Pago`; contratos marcados manualmente como concluídos permanecem `Concluído`. O status usa sempre a **parcela pendente mais antiga** (nunca uma parcela já paga), então um contrato com próximo pagamento em 1 dia mostra `No prazo`.
- Pagamentos mensais gerados a partir de `paymentStartDate`/`endDate` e do valor mensal (`Contract.value`); sem `paymentStartDate`, usa `startDate`.
- Pagamentos pendentes aparecem no calendário/agenda (`EventType.payment`) e nas ações pendentes do dashboard; ao confirmar ou marcar atraso, eventos e Google Calendar são sincronizados. Pagamentos não geram lembretes.
- Exportar Excel e PDF; importar planilha completa (contratos a partir do dashboard).
- Criar via dialog (`/contracts/new` redireciona para `/contracts`).
- Editar via dialog.
- Detalhe em cards; upload de PDF; lista de pagamentos com **Confirmar pagamento**, **Pago com atraso** e **Marcar pendente**.
- Formulário com máscara de moeda; **Data de Início do Contrato** no bloco principal, **Data de Início do Pagamento** e **Data de Término** em Pagamentos, todas em `DD/MM/AAAA`. Não há campo de duração em meses; término vazio calcula 12 meses a partir do início do pagamento.

### Lembretes (`/reminders`)
- Coluna **Status** (badge): Pendente, Concluído.
- Coluna **Conclusão**: ícone sempre visível para marcar/reabrir lembrete.
- Coluna **Editar**: botão de lápis e mover para lixeira.
- Lista com busca, filtros, sort, paginação, seleção em massa; estado persistido na URL.
- Visões ativos/arquivados via `ViewTabs` compartilhado.
- Concluir/reabrir (individual e em massa), arquivar, mover para a lixeira, restaurar, excluir permanentemente.
- Busca por rótulo do tipo, mensagem e cliente, não pelo valor bruto do tipo.
- Criar/editar em dialog; exclusão individual.
- Sem import/export.

### Lixeira (`/trash`)
- Visão unificada de clientes, contratos e lembretes excluídos; única destino de exclusão.
- Busca, filtro por tipo, paginação (30), seleção, estado persistido na URL.
- Restaurar e excluir permanentemente.
- Sem ordenação, import/export, criação.

### Planilha (`/spreadsheet`)
- Importar modelo XLSX (6 abas) via job em background.
- Exportar Dashboard & Lembretes.
- Exportar planilha completa.
- Cards informativos das abas.

### Configurações (`/settings`)
- Abas: Perfil, Senha, Tema, Integrações, Preferências de notificação, Raysse Bot, Processos em segundo plano, Usuários (admin).
- Deep-link por `?tab=` com whitelist e `router.replace({ scroll: false })`; retorno do Google para `?tab=integrations`.
- Perfil, senha, tema (presets/cor/modo), Google Calendar, preferências, bot, jobs, papéis. `autoCreateEvents`/`googleCalendarId` pertencem somente a Integrações. A aba Perfil inclui o botão `Sair da conta` (logout via server action).
- Abas controladas por estado (não usa `Tabs`), com `<nav aria-label>`, `role="tablist"`, `aria-selected`, `aria-controls` e navegação por setas/Home/End.

### Raysse Bot (`/assistant`)
- Chat com página dedicada e widget flutuante minimizável no canto inferior direito (oculto em `/assistant` e controlado por `botWidgetEnabled`).
- Respostas em português com base em clientes, contratos e lembretes do usuário, em modo somente leitura para perguntas.
- Anexo de planilha no chat: leitura local, análise prévia com contagens, avisos e duplicados, classificação de clientes/contratos por seções e cabeçalhos (inclusive contratos sem número de PI), eventos importados automaticamente, revisão guiada item por item (mostra a linha, permite importar/não importar/não sei/corrigir todos os campos do site e voltar), opção **Importar tudo de uma vez**, confirmação explícita e importação via job em segundo plano; contratos importados geram parcelas mensais e eventos de pagamento.
- Configuração na aba `Raysse Bot` de `/settings?tab=bot`: nome do assistente, preferências de resposta e exibição do widget.
- Provedor compatível com OpenAI configurado por `AI_API_KEY`/`AI_BASE_URL`/`AI_MODEL`; sem chave, a UI explica como configurar.
- Limite de 20 mensagens por minuto por usuário.

### Notificações (`/notifications`)
- Feed de notificações; marcar como lida/todas.
- Notificações do navegador via service worker.

## Padrão compartilhado de listas (obrigatório)

Arquivos de referência:
- `components/clients/clients-table.tsx`
- `components/contracts/contract-table.tsx`
- `components/reminders/reminders-view.tsx`
- `components/trash/trash-view.tsx`

Elementos comuns:
- `Input type="search"` com `aria-label`. Busca por **rótulos visíveis** (nome fantasia, CNPJ, responsável, status resolvido, próxima ação, tipo formatado), nunca por valores crus; normalização de caixa/acentos em `lib/search.ts` (`matchesQuery`).
- `Select` de filtros (status, tipo, responsável) com `aria-label` no `SelectTrigger`.
- `SortFilter` (`components/ui/sort-filter.tsx`): valor público `campo|direção`, opção “Padrão” e trigger mostrando a seleção; comparadores com desempate por `id` e datas nulas sempre ao fim.
- Estado da lista (busca, filtros, ordenação, página, tamanho) na URL via `lib/list-query.ts` (`parseListQuery`, `buildQueryString`, `listQueryHref`), lido na página server e reescrito com `router.replace(..., { scroll: false })`; links de detalhe preservam a query.
- Abas de visão (`active`/`archived`) via `ViewTabs` (`components/layout/view-tabs.tsx`), com `aria-current`.
- Paginação client-side (`components/ui/pagination.tsx`), padrão 30 itens, seletor 10/30/50/100, `role="status"` na contagem, `aria-current="page"`, `aria-label` no seletor e nos botões.
- Seleção por long-press (450ms) em touch e mouse (`pointerType === "touch" | "mouse"`) e checkbox no cabeçalho com `indeterminate` e `aria-label`; seleção limpa ao trocar de página.
- Barra de ações em massa quando `selected.size > 0`, com “Limpar seleção (N)” — distinto de “Limpar busca e filtros”.
- Acesso por teclado via `button` na célula identificadora (sem `cursor-pointer` na linha).
- Confirmação destrutiva via `AlertDialog`, título dinâmico, descrição com consequência e botão com o verbo da ação; `variant="destructive"` apenas para exclusão definitiva; `try/catch/finally` e toast de erro.
- Toasts com `type: "success" | "error"` e textos específicos (nunca apenas “Concluído”).
- Estado vazio: “Nenhum X cadastrado.” vs. “Nenhum X encontrado.” + “Limpar busca e filtros”; contagem com `role="status"`.
- Orientação em páginas profundas via `Breadcrumb` (`components/layout/breadcrumb.tsx`) e slot `breadcrumb` do `PageHeader`.
- Tabela com container único de scroll (`overflow-auto`) e `min-w-[700–900px]`.
- Badges de status com variantes e texto (não apenas cor).

## Regras de paridade

1. Ao criar ou alterar um módulo de lista, comparar com Clientes, Contratos e Lembretes.
2. Reutilizar a mesma estrutura de busca, filtros, ordenação, paginação, seleção e ações em massa.
3. Não deixar um módulo sem um recurso presente nos demais sem justificativa funcional documentada aqui.
4. Diferenças permitidas:
   - Lixeira não tem ordenação/exportação por ser visão unificada de curta duração.
   - Notificações não têm paginação/exportação por serem feed simples.
   - Dashboard é composto por cards/listas, não tabela paginada.
   - Ações exclusivas (concluir lembrete, upload de PDF) não precisam existir nos outros.
5. Ao adicionar um recurso em um módulo, avaliar se os módulos equivalentes também devem recebê-lo.

## Desvios conhecidos (corrigir apenas quando o arquivo for tocado, com aprovação)

- Configurações usam abas controladas por estado em vez de `Tabs` do shadcn, com ARIA, navegação por teclado e deep-link `?tab=` validado por whitelist.
- Contratos não têm página dedicada de criação (`/contracts/new` redireciona).
- Cabeçalho de detalhe de cliente usa avatar circular; contrato usa ícone quadrado.
- Lembretes usam `Input type="date"` em vez de `Calendar`/`Popover`.
- Lembretes não têm exportação/importação.
- Lixeira não tem ordenação.

## Funcionalidades compartilhadas (globais)

- Autenticação e escopo por papel (`admin`/`vendor`).
- Soft delete/arquivamento (`deletedAt`/`archivedAt`) e lixeira unificada.
- Jobs em background para importação/sincronização.
- Notificações in-app + navegador.
- Integração Google Calendar.
- Importação/exportação XLSX/PDF com modelo unificado.
- Eventos de clientes (último contato, próximo contato, próxima ação, vídeo semanal/mensal, vencimento e mudança de anúncio) gerados/regenerados automaticamente.
- Pagamentos mensais de contratos (`ContractPayment`) com status `No prazo`/`Dia do pagamento`/`Atrasado`/`Pago com atraso`/`Pago`, propagados para calendário, agenda, ações pendentes do dashboard, notificações e Google Calendar; não são exibidos em Lembretes nem no painel Lembretes do dashboard.
