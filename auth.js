function requireLogin(req, res, next) {
  if (req.session && req.session.userId) {
    return next();
  }
  return res.redirect('/login');
}

function exposeUser(req, res, next) {
  res.locals.currentUser = req.session && req.session.user
    ? req.session.user
    : null;
  next();
}

module.exports = {
  requireLogin,
  exposeUser
};

