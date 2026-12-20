# Motor de respostas visuais

Um arquivo só (`motor.js`) que transforma **dados curtos** em uma resposta visual, animada e clicável:
mapa mental, cena animada, passos, corrida de barras, números, cartões, quiz e botões de decisão.

A ideia: em vez de escrever uma tela inteira a cada resposta, quem responde manda só os dados.
O motor cuida do desenho, do movimento, do claro/escuro, do celular e da recompensa
(barra de exploração, `+1`, confete e som opcional).

- Sem dependências. Funciona dentro dos widgets do chat do Claude e em qualquer página HTML.
- Todo texto vindo dos dados entra como texto puro (nunca como HTML).
- Respeita "reduzir movimento" do sistema.

## Uso

```html
<div id="m">Carregando...</div>
<script src="https://cdn.jsdelivr.net/gh/theusveyra/motor-respostas@v1.0.0/motor.min.js"></script>
<script>
Motor.render('m', {
  resumo: 'Frase curta para leitor de tela',
  blocos: [ /* um ou mais blocos, na ordem */ ],
  acoes: [ { n: 'Fazer isso', p: 'texto enviado ao chat', top: true }, 'Outra opção|texto enviado' ]
});
</script>
```

Use sempre uma versão fixa (`@v1.0.0`). Versão fixa nunca muda e fica em cache para sempre.

### Opções gerais

| Chave | O que faz |
| --- | --- |
| `blocos` | Lista de blocos (abaixo). |
| `acoes` | Botões de decisão no fim. Cada um envia `p` ao chat. `top:true` destaca um (no máximo um). |
| `resumo` | Texto escondido para leitor de tela. |
| `som` | `true` já começa com som ligado (padrão: desligado, com botão para ligar). |
| `progresso` | `false` esconde a barra de exploração. |
| `tema` | `'escuro'` ou `'claro'` força o tema (padrão: segue a página). |

Todo bloco aceita `h` (rótulo curto acima do bloco).
Cores: `verde` `roxo` `coral` `rosa` `cinza` `azul` `lima` `ambar` `vermelho`.
Ícones (`ic`): nomes do [Tabler Icons](https://tabler.io/icons), sem o prefixo `ti-`.

Onde a lista é de itens simples, vale o atalho em texto: `'nome|subtítulo|detalhe'`.

## Blocos

### `mapa` — mapa mental clicável

```js
{ t: 'mapa', centro: 'Kaggle', sub: 'Site do Google', ramos: [
  'Notebook na nuvem|Código roda lá|Detalhe que aparece ao clicar',
  { n: 'Limites', s: 'Máx 12h', d: 'Detalhe', cor: 'coral', ic: 'clock', p: 'pergunta ao aprofundar' }
] }
```

Cada ramo: `n` nome, `s` subtítulo, `d` detalhe ao clicar, `cor`, `ic`, `p` (pergunta do botão
"Aprofundar"; `p:false` tira o botão). Pulsos saem do centro chamando para os ramos ainda não vistos.

### `cena` — cena animada por roteiro

Caixas numa grade, setas entre elas e botões que rodam um roteiro.

```js
{ t: 'cena', cols: 4, dica: 'Aperta Run All',
  grupos: [ { n: 'Máquina do Google', de: [2, 1], ate: [4, 2], cor: 'roxo' } ],   // [coluna, linha]
  nos: [
    { id: 'nav', n: 'Teu navegador', s: 'Esperando', c: 1, l: 1, a: 2, cor: 'cinza', ic: 'browser' },
    { id: 'nb',  n: 'Notebook', c: 2, l: 1, w: 3 },
    { id: 'gpu', n: '2 GPUs', c: 2, l: 2, barra: 0, off: true }
  ],
  elos: [ ['nav', 'nb'], ['nb', 'gpu'] ],
  botoes: [ { n: 'Run All', ic: 'player-play', faz: [
    ['zera'], ['diz', 'Mandando rodar...'], ['voa', 'nav', 'nb'],
    ['liga', 'gpu'], ['barra', 'gpu', 0.6], ['diz', 'No ar!', 'ok'], ['festa', 'nav']
  ] } ],
  inicio: [ /* roteiro opcional que roda sozinho ao aparecer */ ]
}
```

Nó: `id`, `n`, `s`, `c` coluna, `l` linha, `w` largura em colunas, `a` altura em linhas, `cor`, `ic`,
`barra` (0 a 1, mostra um medidor), `off:true` (começa apagado).
Elo: `[de, para]` ou `[de, para, 'hv' | 'vh']` para fazer cotovelo.
Em tela estreita a grade troca linhas por colunas sozinha.

Verbos do roteiro:

| Verbo | Efeito |
| --- | --- |
| `['diz', texto, tom]` | Mensagem embaixo. `tom`: `ok`, `erro`, `alerta`. |
| `['voa', a, b, ms]` | Bolinha viaja de `a` até `b` (espera chegar). |
| `['liga', id, ...]` / `['desliga', id, ...]` | Acende ou apaga caixas. |
| `['barra', id, 0..1]` | Enche o medidor da caixa. |
| `['txt', id, texto]` | Troca o subtítulo. |
| `['cor', id, cor]` | Troca a cor da caixa. |
| `['pisca', id]` | Dá um pulo na caixa. |
| `['flui', a, b]` / `['para', a, b]` | Liga ou desliga o tracejado correndo na seta. |
| `['espera', ms]` | Pausa. |
| `['festa', id]` | Confete (na caixa, ou no meio se não passar `id`). |
| `['som', 'ok' | 'no' | 'win' | 'tick']` | Toca um som (se o som estiver ligado). |
| `['zera']` | Volta tudo ao estado inicial. |
| `['junto', passo, passo, ...]` | Roda vários passos ao mesmo tempo. |

### `passos` — passo a passo

```js
{ t: 'passos', cor: 'verde', auto: false, itens: [
  { n: 'Baixa o modelo', s: '7 GB', d: 'Explicação', ic: 'download' },
  'Sobe nas GPUs|2 placas|Explicação'
] }
```

`auto:true` avança sozinho (`ritmo` em ms, padrão 2200).

### `corrida` — barras disputando

```js
{ t: 'corrida', un: 's', menor: true, nota: 'Tempos estimados', itens: ['Do zero|50', 'Motor|10'] }
```

`menor:true`: ganha o menor valor (as barras andam na mesma velocidade e a menor chega antes).
Sem `menor`: ganha o maior. Item: `n`, `v`, `cor`.

### `numeros` — números que contam

```js
{ t: 'numeros', itens: [
  { n: 'Cota usada', v: 3.4, un: 'h', de: 30 },        // com medidor "de 30 h"
  { n: 'Custo', v: 0, pre: 'R$ ', s: 'de graça', cor: 'roxo' },
  'Velocidade|20.8|tok/s'
] }
```

### `cartoes` — opções lado a lado

```js
{ t: 'cartoes', itens: [
  { n: 'Opção A', s: 'Resumo', d: 'Abre ao clicar', ic: 'edit' },
  { n: 'Opção B', s: 'Resumo', d: 'Abre ao clicar', ic: 'cloud', top: true, tag: 'recomendado', p: 'pergunta' }
] }
```

### `quiz` — pergunta rápida

```js
{ t: 'quiz', q: 'Pergunta?', ops: ['A', 'B', 'C'], certa: 1, ex: 'Explicação ao acertar' }
```

### `nota` — aviso de uma linha

```js
{ t: 'nota', tom: 'alerta', x: 'Texto curto' }   // tom: info, ok, alerta, erro
```

## Recompensa

Cada coisa clicável (ramo, botão de cena, passo, cartão, quiz) conta um ponto na barra do topo.
Primeiro clique dá `+1`; ao completar tudo, confete. O som vem desligado e liga no ícone do topo.

## Versões

- `v1.0.0` — primeira versão: mapa, cena, passos, corrida, numeros, cartoes, quiz, nota, acoes.

Para mudar o motor: edite `motor.js`, suba, crie uma nova tag (`v1.0.1`, ...) e use a tag nova no link.

## Licença

MIT.
