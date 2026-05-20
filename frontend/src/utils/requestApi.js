import { API_BASE_URL } from './constants';

const defaultHeaders = (token) => ({
  Authorization: `Bearer ${token}`,
  'Content-Type': 'application/json',
});

async function parseResponse(response, fallbackError) {
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.success === false) {
    throw new Error(payload.error || payload.message || fallbackError);
  }
  return payload;
}

export async function createRequest(payload, token) {
  const response = await fetch(`${API_BASE_URL}/requests/create`, {
    method: 'POST',
    headers: defaultHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseResponse(response, 'Failed to create request');
}

export async function getUserRequests(userId, token) {
  const response = await fetch(`${API_BASE_URL}/requests/user/${userId}`, {
    method: 'GET',
    headers: defaultHeaders(token),
  });
  return parseResponse(response, 'Failed to fetch user requests');
}

export async function getAdminRequests(filters, token) {
  const params = new URLSearchParams();

  if (filters?.category) params.set('category', filters.category);
  if (filters?.status) params.set('status', filters.status);
  if (filters?.admin) params.set('admin', filters.admin);

  const query = params.toString();
  const endpoint = `${API_BASE_URL}/requests/admin${query ? `?${query}` : ''}`;

  const response = await fetch(endpoint, {
    method: 'GET',
    headers: defaultHeaders(token),
  });
  return parseResponse(response, 'Failed to fetch admin requests');
}

export async function updateRequestStatus(payload, token) {
  const response = await fetch(`${API_BASE_URL}/requests/update-status`, {
    method: 'PATCH',
    headers: defaultHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseResponse(response, 'Failed to update status');
}

export async function updateRequestProgress(payload, token) {
  const response = await fetch(`${API_BASE_URL}/requests/update-progress`, {
    method: 'PATCH',
    headers: defaultHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseResponse(response, 'Failed to update progress');
}

export async function addRequestComment(payload, token) {
  const response = await fetch(`${API_BASE_URL}/requests/comment`, {
    method: 'POST',
    headers: defaultHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseResponse(response, 'Failed to add comment');
}

// ============================================
// CLASSIFICATION MANAGEMENT APIs
// ============================================

// Buildings
export async function getBuildings() {
  const response = await fetch(`${API_BASE_URL}/buildings`);
  return parseResponse(response, 'Failed to fetch buildings');
}

// Rooms
export async function getRoomsByBuilding(building) {
  const response = await fetch(`${API_BASE_URL}/rooms/by-building/${building}`);
  return parseResponse(response, 'Failed to fetch rooms');
}

// Categories
export async function getCategories() {
  const response = await fetch(`${API_BASE_URL}/categories`);
  return parseResponse(response, 'Failed to fetch categories');
}

export async function createCategory(categoryName, token) {
  const response = await fetch(`${API_BASE_URL}/categories`, {
    method: 'POST',
    headers: defaultHeaders(token),
    body: JSON.stringify({ CategoryName: categoryName }),
  });
  return parseResponse(response, 'Failed to create category');
}

export async function updateCategory(categoryId, categoryName, status, token) {
  const response = await fetch(`${API_BASE_URL}/categories/${categoryId}`, {
    method: 'PUT',
    headers: defaultHeaders(token),
    body: JSON.stringify({ CategoryName: categoryName, Status: status }),
  });
  return parseResponse(response, 'Failed to update category');
}

export async function deleteCategory(categoryId, token) {
  const response = await fetch(`${API_BASE_URL}/categories/${categoryId}`, {
    method: 'DELETE',
    headers: defaultHeaders(token),
  });
  return parseResponse(response, 'Failed to delete category');
}

// Brands
export async function getBrands() {
  const response = await fetch(`${API_BASE_URL}/brands`);
  return parseResponse(response, 'Failed to fetch brands');
}

export async function createBrand(brandName, token) {
  const response = await fetch(`${API_BASE_URL}/brands`, {
    method: 'POST',
    headers: defaultHeaders(token),
    body: JSON.stringify({ BrandName: brandName }),
  });
  return parseResponse(response, 'Failed to create brand');
}

export async function updateBrand(brandId, brandName, status, token) {
  const response = await fetch(`${API_BASE_URL}/brands/${brandId}`, {
    method: 'PUT',
    headers: defaultHeaders(token),
    body: JSON.stringify({ BrandName: brandName, Status: status }),
  });
  return parseResponse(response, 'Failed to update brand');
}

export async function deleteBrand(brandId, token) {
  const response = await fetch(`${API_BASE_URL}/brands/${brandId}`, {
    method: 'DELETE',
    headers: defaultHeaders(token),
  });
  return parseResponse(response, 'Failed to delete brand');
}

// Product UID Generation
export async function getLastUidInRoom(roomId) {
  const response = await fetch(`${API_BASE_URL}/products/last-uid/${roomId}`);
  return parseResponse(response, 'Failed to fetch last UID');
}
