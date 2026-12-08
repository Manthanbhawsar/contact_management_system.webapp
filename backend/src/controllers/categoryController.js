const categoryModel = require('../models/categoryModel');
const {
  createHttpError,
  validateCategoryPayload,
} = require('../middleware/validateRequest');

async function listCategories(req, res, next) {
  try {
    const categories = await categoryModel.getAllCategoriesForUser(req.user.user_id);
    return res.json({ categories });
  } catch (err) {
    return next(err);
  }
}

async function createCategory(req, res, next) {
  try {
    const { category_name } = validateCategoryPayload(req.body);
    const category = await categoryModel.createCategory(category_name);
    return res.status(201).json({
      message: 'Category created successfully.',
      category,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateCategory(req, res, next) {
  try {
    const categoryId = Number(req.params.id);
    if (!Number.isInteger(categoryId) || categoryId <= 0) {
      throw createHttpError(400, 'Invalid category ID.');
    }
    const { category_name } = validateCategoryPayload(req.body);
    const updated = await categoryModel.updateCategory(categoryId, category_name);
    if (!updated) {
      throw createHttpError(404, 'Category not found.');
    }
    return res.json({
      message: 'Category updated successfully.',
      category: updated,
    });
  } catch (err) {
    return next(err);
  }
}

async function removeCategory(req, res, next) {
  try {
    const categoryId = Number(req.params.id);
    if (!Number.isInteger(categoryId) || categoryId <= 0) {
      throw createHttpError(400, 'Invalid category ID.');
    }
    const deleted = await categoryModel.deleteCategory(categoryId);
    if (!deleted) {
      throw createHttpError(404, 'Category not found.');
    }
    return res.json({ message: 'Category deleted successfully.' });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listCategories,
  createCategory,
  updateCategory,
  removeCategory,
};
