module.exports = require('@strapi/strapi').factories.createCoreRouter(
  'api::piece.piece',
  { only: ['find'] },
)
