/* GR Frames · ajustes de quem publica (opcional).
   plausible: o domínio cadastrado no Plausible (plausible.io) para contar visitas
              e usos (sem cookies). Deixe '' para não contar nada.
   errorEndpoint: um endereço que recebe os erros do app por POST (JSON), por
              exemplo um webhook. Deixe '' para os erros ficarem só no navegador
              de quem usa (eles aparecem em Sobre > Erros). */
window.GRF_CONFIG = {
  plausible: '',
  errorEndpoint: '',
};
