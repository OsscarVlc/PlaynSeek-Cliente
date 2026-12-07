// Valores para produccion (ng build)
// La API corre en una EC2 del Learner Lab; Caddy le da HTTPS con el dominio de sslip.io
export const environment = {
  production: true,
  apiUrl: 'https://23-22-94-63.sslip.io',
  socketUrl: 'https://23-22-94-63.sslip.io',
};
