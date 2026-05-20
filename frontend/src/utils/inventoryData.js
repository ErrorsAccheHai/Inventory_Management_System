// src/utils/inventoryData.js
import { API_BASE_URL } from "./constants";

// Helper to get auth headers from localStorage
function getAuthHeaders() {
  const stored = localStorage.getItem("auth");
  if (stored) {
    try {
      const parsed = JSON.parse(stored);
      if (parsed?.token) {
        return {
          'Authorization': `Bearer ${parsed.token}`,
          'Content-Type': 'application/json',
        };
      }
    } catch (e) {
      console.error('Error parsing auth from localStorage:', e);
    }
  }
  return { 'Content-Type': 'application/json' };
}

// Helper to normalize API responses
async function parseDataResponse(res) {
  if (!res.ok) {
    const errorText = await res.text().catch(() => 'Unknown error');
    console.error(`API Error: ${res.status} ${res.statusText}`, errorText);
    
    // Try to parse as JSON for better error message
    try {
      const errorJson = JSON.parse(errorText);
      throw new Error(errorJson.error || errorJson.message || `Request failed with status ${res.status}`);
    } catch (e) {
      throw new Error(`Request failed with status ${res.status}: ${errorText}`);
    }
  }
  
  const json = await res.json();

  // If backend returns array directly:
  if (Array.isArray(json)) return json;

  // If backend returns { success: true, data: [...] }
  if (json && Array.isArray(json.data)) return json.data;

  return [];
}

// GET products
export async function fetchProducts(userRooms = null) {
  try {
    let url = `${API_BASE_URL}/products`;
    
    // Note: userRooms parameter is kept for backward compatibility,
    // but backend now uses the authenticated user's rooms from JWT token
    if (userRooms) {
      url += `?userRooms=${encodeURIComponent(userRooms)}`;
    }
    
    console.log('fetchProducts: Requesting', url);
    const headers = getAuthHeaders();
    console.log('fetchProducts: Using headers:', headers.Authorization ? 'Bearer token present' : 'No auth token');
    
    const res = await fetch(url, { headers });
    return await parseDataResponse(res);
  } catch (error) {
    console.error('fetchProducts failed:', error);
    throw error;
  }
}

// Fetch paginated products (admin usage)
export async function fetchProductsPage(page = 1, limit = 20, userRooms = null, search = '') {
  try {
    let url = `${API_BASE_URL}/products?page=${page}&limit=${limit}`;
    if (userRooms) url += `&userRooms=${encodeURIComponent(userRooms)}`;
    if (search) url += `&search=${encodeURIComponent(search)}`;
    const headers = getAuthHeaders();
    const res = await fetch(url, { headers });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || json.message || `Request failed with status ${res.status}`);
    return json;
  } catch (error) {
    console.error('fetchProductsPage failed:', error);
    throw error;
  }
}

// GET admins (supports both /admins and /tbladmin)
export async function fetchAdmins() {
  try {
    console.log('fetchAdmins: Requesting', `${API_BASE_URL}/admins`);
    const headers = getAuthHeaders();
    console.log('fetchAdmins: Using headers:', headers.Authorization ? 'Bearer token present' : 'No auth token');
    
    // Try /admins first
    let res = await fetch(`${API_BASE_URL}/admins`, { headers });

    // If route doesn't exist but you still use /api/tbladmin on server
    if (res.status === 404) {
      console.log('fetchAdmins: /admins not found, trying /tbladmin');
      res = await fetch(`${API_BASE_URL}/tbladmin`, { headers });
    }

    return await parseDataResponse(res);
  } catch (error) {
    console.error('fetchAdmins failed:', error);
    throw error;
  }
}

// Aggregate products by name, model, and location
export function aggregateProducts(products) {
  const grouped = new Map();

  products.forEach((product) => {
    // Create a unique key based on ProductName, Model, and Room
    const name = product.ProductName || product.ItemName || 'Unknown';
    const model = product.Model || product.SerialCode || 'NA';
    const room = product.Room || 'Unknown';
    const category = product.CategoryName || product.Category || 'Unknown';
    
    const key = `${name}|${model}|${room}`;

    if (grouped.has(key)) {
      // Aggregate existing entry
      const existing = grouped.get(key);
      existing.quantity += (product.Quantity || product.Stock || 1);
      existing.count += 1;
      existing.ids.push(product._id || product.ID);
    } else {
      // Create new aggregated entry
      grouped.set(key, {
        ...product,
        ProductName: name,
        ItemName: name,
        Model: model,
        Room: room,
        Category: category,
        CategoryName: category,
        quantity: product.Quantity || product.Stock || 1,
        count: 1, // Number of individual items
        ids: [product._id || product.ID],
        // Keep minimum stock from first item
        minimumStock: product.minimumStock || 5,
      });
    }
  });

  // Convert map to array and recalculate lowStock based on aggregated quantity
  return Array.from(grouped.values()).map(item => {
    const totalQty = item.quantity;
    const minStock = item.minimumStock || 5;
    
    return {
      ...item,
      Quantity: totalQty,
      Stock: totalQty,
      lowStock: totalQty < 3, // Low stock only when quantity is 1 or 2
      aggregatedCount: item.count, // How many individual items were combined
    };
  });
}

// Stats from products array
export function computeInventoryStats(products) {
  const totalItems = products.length;

  let available = 0;
  let notWorking = 0;
  let moved = 0;
  let damaged = 0;
  let inUse = 0;
  let needsRepair = 0;

  const roomCount = new Map();
  const buildingCount = new Map();
  const categoryCount = new Map();

  products.forEach((p) => {
    const remarks = (p.Remarks || "").toLowerCase();
    const status = String(p.Status || '').toLowerCase();
    const condition = String(p.condition || '').toLowerCase();

    if (status.includes('not working') || remarks.includes('not working') || status.includes('dead')) {
      notWorking++;
    } else if (remarks.includes('moved')) {
      moved++;
    } else if (remarks.includes('damaged') || status.includes('damaged') || condition === 'poor') {
      damaged++;
    } else if (status.includes('needs_repair') || remarks.includes('repair') || condition === 'poor') {
      needsRepair++;
    } else if (remarks.includes('in use')) {
      inUse++;
    } else {
      available++;
    }

    if (p.Room) {
      roomCount.set(p.Room, (roomCount.get(p.Room) || 0) + 1);
    }
    if (p.Building) {
      buildingCount.set(p.Building, (buildingCount.get(p.Building) || 0) + 1);
    }
    const category = p.CategoryName || p.CatID || "Unknown";
    categoryCount.set(category, (categoryCount.get(category) || 0) + 1);
  });

  const uniqueRooms = roomCount.size;

  return {
    totalItems,
    available,
    notWorking,
    moved,
    damaged,
    needsRepair,
    inUse,
    roomCount,
    buildingCount,
    categoryCount,
    uniqueRooms,
  };
}
