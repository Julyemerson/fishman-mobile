import { isAxiosError } from 'axios';

/** Mensagem curta para mostrar ao produtor a partir de um erro da API. */
export function errorMessage(error: unknown): string {
  if (isAxiosError(error)) {
    if (!error.response) return 'Sem conexão com o servidor.';
    const message = error.response.data?.message;
    if (typeof message === 'string') return message;
    if (Array.isArray(message)) return message.join(' ');
    return `Erro ${error.response.status} do servidor.`;
  }
  return 'Erro inesperado.';
}
