module.exports = {
  async bootstrap({ strapi }) {
    const { catalog } = await import('../../public/taste.mjs')
    const pieces = strapi.documents('api::piece.piece')
    for (const { id, name, material, color } of catalog) {
      if (!(await pieces.findFirst({ filters: { slot: id } }))) {
        await pieces.create({
          data: {
            slot: id,
            name,
            material,
            finish: '#' + color.toString(16).padStart(6, '0'),
          },
        })
      }
    }
    const roles = strapi.db.query('plugin::users-permissions.role')
    const permissions = strapi.db.query('plugin::users-permissions.permission')
    const role = await roles.findOne({ where: { type: 'public' } })
    const action = 'api::piece.piece.find'
    if (!(await permissions.findOne({ where: { action, role: role.id } }))) {
      await permissions.create({ data: { action, role: role.id } })
    }
  },
}
