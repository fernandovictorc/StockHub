import { getResumoGerencial, listAlertasEstoque } from '../repositories/alertaIndicadorRepository.js';

export async function listarAlertas() {
  return listAlertasEstoque();
}

export async function obterResumo() {
  return getResumoGerencial();
}
