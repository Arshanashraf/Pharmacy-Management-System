const userService = require('../services/userService');
const { asyncHandler } = require('../middleware/errorHandler');

const list = asyncHandler(async (req, res) => {
  const data = await userService.listUsers(req.query);
  res.json({ success: true, data });
});

const create = asyncHandler(async (req, res) => {
  const data = await userService.createUser(req.body);
  res.status(201).json({ success: true, data, message: 'User created successfully.' });
});

const update = asyncHandler(async (req, res) => {
  const data = await userService.updateUser(req.params.id, req.user.id, req.body);
  res.json({ success: true, data, message: 'User updated successfully.' });
});

module.exports = { list, create, update };
