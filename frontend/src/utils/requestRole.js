export const REQUEST_ROLES = {
  USER: 'user',
  MAIN_ADMIN: 'main_admin',
  HARDWARE_ADMIN: 'hardware_admin',
  SOFTWARE_ADMIN: 'software_admin',
  ELECTRONICS_ADMIN: 'electronics_admin',
};

export const getRequestRole = (user) => {
  const username = String(user?.username || '').trim().toLowerCase();

  if (username === 'admin' || username === 'main_admin') {
    return REQUEST_ROLES.MAIN_ADMIN;
  }

  if (username === 'hardware_admin') {
    return REQUEST_ROLES.HARDWARE_ADMIN;
  }

  if (username === 'software_admin') {
    return REQUEST_ROLES.SOFTWARE_ADMIN;
  }

  if (username === 'electronics_admin') {
    return REQUEST_ROLES.ELECTRONICS_ADMIN;
  }

  return REQUEST_ROLES.USER;
};

export const getCategoryForDepartmentRole = (role) => {
  switch (role) {
    case REQUEST_ROLES.HARDWARE_ADMIN:
      return 'hardware';
    case REQUEST_ROLES.SOFTWARE_ADMIN:
      return 'software';
    case REQUEST_ROLES.ELECTRONICS_ADMIN:
      return 'electronics';
    default:
      return '';
  }
};
