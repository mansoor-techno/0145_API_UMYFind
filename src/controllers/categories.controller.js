const Category = require('../models/category.model');
const { ApiError, ok, created } = require('../utils/response');
const { validateCategory, normalizeCustomFields } = require('../utils/validators');

function parseId(value) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new ApiError(404, 'Category not found');
  return id;
}

// GET /api/categories?q= (CAT-2, CAT-5, CAT-6)
async function list(req, res) {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const categories = await Category.findAll(q);
  return ok(res, { categories });
}

// GET /api/categories/:id
async function getOne(req, res) {
  const category = await Category.findById(parseId(req.params.id));
  if (!category) throw new ApiError(404, 'Category not found');
  return ok(res, { category });
}

function readBody(body) {
  const errors = validateCategory(body);
  if (Object.keys(errors).length) throw new ApiError(400, 'Please check the form', errors);
  return {
    name: String(body.name).trim(),
    icon: body.icon,
    customFields: normalizeCustomFields(body.customFields || []),
  };
}

// POST /api/categories (CAT-1, admin only)
async function create(req, res) {
  const data = readBody(req.body);
  if (await Category.nameTaken(data.name)) {
    throw new ApiError(409, 'A category with this name already exists', { name: 'Name already used' });
  }
  const category = await Category.create(data);
  return created(res, { category }, 'Category created');
}

// PUT /api/categories/:id (CAT-3, admin only)
async function update(req, res) {
  const id = parseId(req.params.id);
  if (!(await Category.findById(id))) throw new ApiError(404, 'Category not found');
  const data = readBody(req.body);
  if (await Category.nameTaken(data.name, id)) {
    throw new ApiError(409, 'A category with this name already exists', { name: 'Name already used' });
  }
  const category = await Category.update(id, data);
  return ok(res, { category }, 'Category updated');
}

// DELETE /api/categories/:id (CAT-4, admin only)
async function remove(req, res) {
  const id = parseId(req.params.id);
  const category = await Category.findById(id);
  if (!category) throw new ApiError(404, 'Category not found');
  if (category.reportCount > 0) {
    throw new ApiError(
      409,
      `This category is used by ${category.reportCount} report(s) and cannot be deleted`,
    );
  }
  await Category.remove(id);
  return ok(res, null, 'Category deleted');
}

module.exports = { list, getOne, create, update, remove };
