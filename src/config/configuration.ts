export default () => ({
  port: parseInt(process.env.PORT || '3001', 10),
  mongoUri: process.env.MONGO_URI || 'mongodb://localhost:27017/api_gateway_inspector',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000',
});
