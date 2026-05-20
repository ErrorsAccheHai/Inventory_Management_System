import React, { createContext, useContext, useEffect, useState } from "react";
import { fetchAdmins, fetchProducts, computeInventoryStats } from "../utils/inventoryData";
import { useAuth } from "./AuthContext";

const InventoryContext = createContext(null);

export function InventoryProvider({ children }) {
  const { user } = useAuth();
  const [products, setProducts] = useState([]);
  const [admins, setAdmins] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  
  // silent=true means refresh data in background without showing the loading spinner
  const loadData = async (silent = false) => {
    if (!user) {
      console.log('InventoryContext: Skipping data load - user not logged in');
      setProducts([]);
      setAdmins([]);
      setStats(null);
      setLoading(false);
      return;
    }

    try {
      if (!silent) setLoading(true);
      setError("");
      
      console.log('InventoryContext: Loading data for user:', user.username, 'Role:', user.role);
      
      const userRooms = (user && user.role !== 'admin') ? user.rooms : null;
      
      const productsData = await fetchProducts(userRooms);
      const adminsData = user.role === 'admin' ? await fetchAdmins() : [];
      
      console.log('InventoryContext: Received', productsData.length, 'products and', adminsData.length, 'admins');
      
      setProducts(productsData);
      setAdmins(adminsData);
      setStats(computeInventoryStats(productsData));
      
      console.log('InventoryContext: Data loaded successfully');
    } catch (err) {
      console.error('InventoryContext: Error loading data:', err);
      setError("Failed to load inventory data: " + err.message);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    console.log('InventoryContext: User changed, reloading data...', user?.username);
    loadData(false);
  }, [user]);

  const value = {
    products, admins, stats, loading, error,
    refreshData: () => loadData(false),
    refreshInventory: () => loadData(true),  // silent refresh — no loading spinner
  };
  return <InventoryContext.Provider value={value}>{children}</InventoryContext.Provider>;
}

export function useInventory() {
  const ctx = useContext(InventoryContext);
  if (!ctx) throw new Error("useInventory must be used within InventoryProvider");
  return ctx;
}
