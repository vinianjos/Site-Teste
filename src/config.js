module.exports = {
  JWT_SECRET: process.env.JWT_SECRET || 'signage_secret_key_change_in_production',
  PORT: process.env.PORT || 3000,
  UPLOAD_MAX_MB: 200,
};
