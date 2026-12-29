// Leis, decretos e portarias acompanhados pelo projeto (página #/leis). Só dados: para incluir uma norma, some um item.
// tipo: BATERIAS (trata de baterias, dos seus metais ou do armazenamento), TRAMITACAO (projeto, ainda não é lei), CONTEXTO (não se aplica ao Baterra).
// data: publicação no Diário Oficial (ou último andamento, em TRAMITACAO). conferido: dia em que a fonte foi lida. A tela ordena pela data.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Normas = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const TIPOS = { BATERIAS: 'Relacionada a baterias', TRAMITACAO: 'Em tramitação', CONTEXTO: 'Só contexto' };
  const LISTA = [
    { id: 'mdic-386-2026', tipo: 'BATERIAS', nome: 'Portaria GM/MDIC 386/2026', tema: 'Pegada de carbono dos veículos e informações de desmontagem', data: '2026-12-24', conferido: '2026-12-29',
      diz: 'No Programa Mover, regula o inventário de carbono das fábricas e a pegada de carbono dos veículos. Nos eletrificados, os fatores de emissão da bateria de propulsão são organizados pela tecnologia do cátodo. Montadoras e importadores devem dar às desmontadoras autorizadas, de graça, as informações de desmontagem de automóveis e comerciais leves.',
      baterra: 'A química da bateria, que o Passaporte já registra, passa a pesar também na conta de carbono do carro. Nos trechos sobre a bateria, a portaria não pede dados de saúde.',
      url: 'https://www.in.gov.br/web/dou/-/portaria-gm/mdic-n-386-de-23-de-dezembro-de-2026-752655880' },
    { id: 'conama-522-2026', tipo: 'CONTEXTO', nome: 'Resolução Conama 522/2026', tema: 'Quem fiscaliza os resíduos sólidos', data: '2026-12-24', conferido: '2026-12-29',
      diz: 'Divide entre União, estados e municípios a fiscalização dos resíduos sólidos, da logística reversa e do Manifesto de Transporte de Resíduos (MTR). Os estados licenciam e fiscalizam as unidades de reciclagem (art. 6º).',
      baterra: 'Não traz regra própria para baterias. Mostra quem pode conferir o MTR, documento que a simulação usa: o estado e, em empreendimentos não licenciados pela União ou pelo estado, o município (arts. 6º e 7º).',
      url: 'https://www.in.gov.br/web/dou/-/resolucao-conama-n-522-de-22-de-dezembro-de-2026-752659679' },
    { id: 'mma-1864-2026', tipo: 'CONTEXTO', nome: 'Portaria GM/MMA 1.864/2026', tema: 'Metas de reciclagem de eletroeletrônicos', data: '2026-12-22', conferido: '2026-12-28',
      diz: 'Fixa metas anuais de coleta e destinação de eletroeletrônicos de uso doméstico, de 18% em 2027 a 40% em 2040.',
      baterra: 'Não se aplica: trata de eletroeletrônicos domésticos, não de baterias de veículos.',
      url: 'https://www.in.gov.br/web/dou/-/portaria-gm/mma-n-1.864-de-18-de-dezembro-de-2026-752146241' },
    { id: 'conama-520-2026', tipo: 'CONTEXTO', nome: 'Resolução Conama 520/2026', tema: 'Lançamento de efluentes', data: '2026-12-17', conferido: '2026-12-29', resumo: true,
      diz: 'Define condições e padrões para lançar efluentes em corpos de água e revoga a Resolução 430/2011.',
      baterra: 'Não trata de baterias. Pode interessar a recicladores que lancem efluentes (hipótese do projeto, a confirmar com eles).',
      url: 'https://www.in.gov.br/web/dou/-/resolucao-conama-n-520-de-15-de-dezembro-de-2026-750678413' },
    { id: 'pl-1874-2022', tipo: 'TRAMITACAO', nome: 'Projeto de Lei 1.874/2022', tema: 'Política Nacional de Economia Circular', data: '2026-12-16', conferido: '2026-12-29', rotuloData: 'Aprovado no Senado em', resumo: true,
      diz: 'Cria a política de economia circular, com estímulo ao reúso, ao reparo e à rastreabilidade. Reserva o termo remanufatura ao fabricante original, a empresa do mesmo grupo ou autorizada por ele; o recondicionamento pode ser feito por qualquer empresa.',
      baterra: 'Pode mudar o nome da rota conforme quem faz o serviço, não o cálculo. Ainda não é lei: em 29/12/2026 aguardava sanção. A leitura usou o texto do Senado de 2024, não a versão final enviada à sanção.', ver: 'vida',
      url: 'https://www25.senado.leg.br/web/atividade/materias/-/materia/153918',
      extra: ['Texto do Senado de 2024, no site da Câmara', 'https://www.camara.leg.br/proposicoesWeb/prop_mostrarintegra?codteor=2404378&filename=Avulso+PL+1874%2F2022'] },
    { id: 'cimce-3-2026', tipo: 'BATERIAS', nome: 'Resolução CIMCE 3/2026', tema: 'Lista de minerais críticos e estratégicos', data: '2026-12-04', conferido: '2026-12-29',
      diz: 'Lista 27 substâncias em três classes de prioridade. Lítio, níquel, cobalto, manganês, grafita e cobre estão na Classe I, a mais alta. Ferro e fosfato, usados nas baterias LFP, estão nas Classes III e II.',
      baterra: 'Os metais que a simulação acompanha até a reciclagem agora têm prioridade oficial. Estar na lista não dá benefício automático (Decreto 13.146/2026, art. 4º, § 7º).',
      url: 'https://www.in.gov.br/web/dou/-/resolucao-cimce-n-3-de-3-de-dezembro-de-2026-748398627' },
    { id: 'mdic-325-2026', tipo: 'BATERIAS', nome: 'Portaria GM/MDIC 325/2026', tema: 'Reciclagem de veículos no Programa Mover', data: '2026-11-09', conferido: '2026-12-29',
      diz: 'A desmontagem ou reciclagem de automóveis e comerciais leves por empresa credenciada gera Unidades de Reciclagem Veicular (URV). As baterias, inclusive as de alta tensão, devem ser retiradas do veículo.',
      baterra: 'Define um ponto de saída da bateria do carro. Se ela pode seguir direto para segunda vida é uma dúvida em aberto.', ver: 'regulacao',
      url: 'https://www.in.gov.br/web/dou/-/portaria-gm/mdic-n-325-de-6-de-novembro-de-2026-743191964' },
    { id: 'decreto-13146-2026', tipo: 'BATERIAS', nome: 'Decreto 13.146/2026', tema: 'Critérios para definir minerais críticos e estratégicos', data: '2026-11-04', conferido: '2026-12-29',
      diz: 'Fixa os critérios para enquadrar um mineral e organizá-lo em classes de prioridade. A análise considera também a oferta vinda de recuperação e reciclagem (art. 2º).',
      baterra: 'Reconhece a reciclagem como fonte desses minerais. Não cria incentivo próprio para baterias.',
      url: 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d13146.htm' },
    { id: 'semc-3199-2026', tipo: 'CONTEXTO', nome: 'Portaria SEMC/MF 3.199/2026', tema: 'Calendário do mercado regulado de carbono (SBCE)', data: '2026-10-29', conferido: '2026-12-29', resumo: true,
      diz: 'Divide em três etapas, a partir de 2027, a obrigação de grandes emissores medirem e relatarem suas emissões.',
      baterra: 'Não se aplica: a obrigação é de grandes emissores dos setores listados, não de quem reusa ou rastreia baterias.',
      url: 'https://www.in.gov.br/web/dou/-/portaria-semc/mf-n-3.199-de-28-de-outubro-de-2026-741116457' },
    { id: 'mma-1778-2026', tipo: 'CONTEXTO', nome: 'Portaria GM/MMA 1.778/2026', tema: 'Sistema Nacional de Logística Reversa (Sisrev-BR)', data: '2026-09-18', conferido: '2026-12-29',
      diz: 'Cria o sistema federal em que entidades gestoras e empresas cadastram seus sistemas de logística reversa e enviam o relatório anual, até 30 de julho.',
      baterra: 'Não traz regra própria para baterias de veículos. Vale acompanhar: se elas ganharem um sistema de logística reversa, o relatório tende a passar por aqui (leitura do projeto).',
      url: 'https://www.in.gov.br/web/dou/-/portaria-gm/mma-n-1.778-de-16-de-setembro-de-2026-732885596' },
    { id: 'pl-2132-2025', tipo: 'TRAMITACAO', nome: 'Projeto de Lei 2.132/2025', tema: 'Política Nacional de Circularidade das Baterias Veiculares', data: '2026-09-16', conferido: '2026-12-29', rotuloData: 'Enviado à Câmara em',
      diz: 'Aprovado no Senado, cria regras para reaproveitar, rastrear e reciclar baterias de veículos elétricos e híbridos. Prevê que o governo possa adotar um sistema de rastreabilidade com passaporte da bateria e dados de origem, ciclos de carga, remanufatura e reuso.',
      baterra: 'É o texto mais próximo do que o Baterra demonstra. Ainda não é lei: em 29/12/2026 constava na Câmara como “Aguardando Recebimento” e pode mudar.',
      url: 'https://www25.senado.leg.br/web/atividade/materias/-/materia/168417',
      extra: ['Resumo da Agência Senado', 'https://www12.senado.leg.br/noticias/materias/2026/09/01/politica-para-reciclagem-de-bateria-de-veiculo-eletrico-vai-a-camara'] },
    { id: 'lei-15506-2026', tipo: 'BATERIAS', nome: 'Lei 15.506/2026', tema: 'Minerais críticos e mineração urbana', data: '2026-09-16', conferido: '2026-12-29',
      diz: 'Inclui baterias e veículos em fim de vida na definição de mineração urbana (art. 2º). Prevê crédito fiscal de até 20% do dispêndio até 31/12/2034, com disputa entre projetos e teto de R$ 1 bilhão por ano de 2030 a 2034 (arts. 17 e 18).',
      baterra: 'É a base do marco de 2034 usado na simulação. Não localizamos, até a conferência, o regulamento do crédito; por isso o cenário-base usa 0%.', ver: 'regulacao',
      url: 'https://www.planalto.gov.br/ccivil_03/_Ato2023-2026/2026/Lei/l15506.htm' },
    { id: 'decreto-13118-2026', tipo: 'BATERIAS', nome: 'Decreto 13.118/2026', tema: 'Conselho dos minerais críticos (CIMCE)', data: '2026-09-16', conferido: '2026-12-29',
      diz: 'Organiza o conselho que habilita os projetos aptos a disputar o crédito da Lei 15.506/2026. O Decreto 13.203/2026 passa a secretaria do conselho para o Ministério de Minas e Energia a partir de 15/01/2027.',
      baterra: 'Mostra quem decide: um projeto de reciclagem de baterias teria de ser habilitado por esse conselho antes de disputar o crédito.',
      url: 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d13118.htm',
      extra: ['Decreto 13.203/2026', 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d13203.htm'] },
    { id: 'aneel-1161-2026', tipo: 'BATERIAS', nome: 'Resolução Normativa ANEEL 1.161/2026', tema: 'Outorga de sistemas de armazenamento', data: '2026-06-24', conferido: '2026-12-29',
      diz: 'Define como pedir autorização para explorar armazenamento de energia de forma autônoma. A outorga vale 35 anos.',
      baterra: 'Vale para quem explora armazenamento de forma autônoma, não para o uso atrás do medidor, que é o foco da segunda vida aqui (leitura do projeto).', ver: 'b2b',
      url: 'https://www.in.gov.br/web/dou/-/resolucao-normativa-aneel-n-1.161-de-2-de-junho-de-2026-714430510' },
    { id: 'mme-136-2026', tipo: 'BATERIAS', nome: 'Portaria Normativa MME 136/2026', tema: 'Diretrizes dos leilões de armazenamento', data: '2026-06-03', conferido: '2026-12-29', resumo: true,
      diz: 'Traz as diretrizes dos dois leilões de baterias realizados em 2 e 4 de dezembro de 2026.',
      baterra: 'Trata de sistemas novos de grande porte. Não comprova contratação de baterias usadas.', ver: 'regulacao',
      url: 'https://www.gov.br/mme/pt-br/acesso-a-informacao/legislacao/portarias/2026/portaria-normativa-mme-n-136-2026.pdf' },
    { id: 'lei-15269-2025', tipo: 'BATERIAS', nome: 'Lei 15.269/2025', tema: 'Marco do armazenamento de energia', data: '2025-11-25', conferido: '2026-12-29',
      diz: 'Dá à ANEEL a regulação do armazenamento de energia, que pode operar de forma autônoma ou integrada a geração, transmissão ou distribuição, e cria incentivo para sistemas em baterias.',
      baterra: 'Reconhece em lei o uso estacionário de baterias, destino da segunda vida. Não traz regra própria para baterias usadas de veículos (leitura do projeto).', ver: 'regulacao',
      url: 'https://www.planalto.gov.br/ccivil_03/_Ato2023-2026/2025/Lei/L15269.htm' },
  ];
  // Mais recentes primeiro; empate mantém a ordem da lista. Filtro vazio traz tudo.
  const listar = tipo => LISTA.filter(n => !tipo || n.tipo === tipo).sort((a, b) => a.data < b.data ? 1 : a.data > b.data ? -1 : 0);
  const contar = tipo => listar(tipo).length;
  const ultimaConferencia = () => LISTA.map(n => n.conferido).sort().pop();
  return { TIPOS, LISTA, listar, contar, ultimaConferencia };
});
