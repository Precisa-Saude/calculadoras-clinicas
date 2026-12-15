# Relação cintura/estatura

## Objetivo

Disponibilizar a RCEst em `/indices` para triagem em adultos.

## Estado atual

O registro inclui `whtr` com duas medidas em centímetros e sem exames.
O módulo de índices também fornece PREVENT, idade equivalente, KDIGO, KFRE,
critérios metabólicos, não-HDL, RCV e os protótipos CKM e NIS. Build, lint
e verificação de tipos passaram, assim como os 329 testes. Inclui as variantes
com HbA1c, relação albumina/creatinina urinária e ambas, sem SDI dos EUA.

Em 15/12/2026 o registro ganhou `prevent` e `metabolic-syndrome`
(`prevention-registry.ts`), com faixas do PREVENT em 7,5% e 20% (diretriz de
síndrome cardiovascular-renal-metabólica de 2026). O NIS foi reescrito a partir
do código dos autores (doi 10.5281/zenodo.10426175) e ganhou `immuneAlerts`.

## Próximos passos

Na aplicação, preencher a altura pelo perfil,
reutilizar a cintura do FLI e conferir a tela sem exames laboratoriais.
Definir um limite visual finito para a faixa aberta em `RiskGaugeBar` e
`RiskGaugeCompact` antes de integrar o pacote. Confirmar elegibilidade e
validação das medidas em centímetros na tela.

## Contexto

O ELSA-Brasil recomenda o limite inclusivo de 0,50 (PMID 29310740).
Usar o valor sem arredondamento para classificar.
