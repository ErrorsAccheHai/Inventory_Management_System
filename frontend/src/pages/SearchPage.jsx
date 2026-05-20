import React, { useState, useEffect } from "react";
import MainLayout from "../components/layouts/MainLayout";
import InventoryTable from "../components/admin/InventoryTable";
import { API_BASE_URL } from "../utils/constants";

export default function SearchPage() {
  // Filter states
  const [selectedBuilding, setSelectedBuilding] = useState("");
  const [selectedRoom, setSelectedRoom] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [searchText, setSearchText] = useState("");
  
  // Data states
  const [buildings, setBuildings] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [categories, setCategories] = useState([]);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  
  const [displayResults, setDisplayResults] = useState(false);

  // Fetch buildings on mount
  useEffect(() => {
    fetchBuildings();
    fetchCategories();
  }, []);

  // Fetch rooms when building changes
  useEffect(() => {
    if (selectedBuilding) {
      fetchRooms(selectedBuilding);
    } else {
      setRooms([]);
      setSelectedRoom("");
    }
  }, [selectedBuilding]);

  const fetchBuildings = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/buildings`);
      const json = await res.json();
      if (json.success) {
        setBuildings(json.data);
      }
    } catch (error) {
      console.error("Error fetching buildings:", error);
    }
  };

  const fetchRooms = async (building) => {
    try {
      const url = `${API_BASE_URL}/rooms?building=${encodeURIComponent(building)}`;
      const res = await fetch(url);
      const json = await res.json();
      if (json.success) {
        setRooms(json.data);
      }
    } catch (error) {
      console.error("Error fetching rooms:", error);
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/categories`);
      const json = await res.json();
      if (json.success) {
        setCategories(json.data);
      }
    } catch (error) {
      console.error("Error fetching categories:", error);
    }
  };

  const handleBuildingChange = (e) => {
    setSelectedBuilding(e.target.value);
    setSelectedRoom("");
    setDisplayResults(false);
  };

  const handleRoomChange = (e) => {
    setSelectedRoom(e.target.value);
    setDisplayResults(false);
  };

  const handleCategoryChange = (e) => {
    setSelectedCategory(e.target.value);
    setDisplayResults(false);
  };

  const handleSearchChange = (e) => {
    setSearchText(e.target.value);
    setDisplayResults(false);
  };

  const handleSearch = () => {
    runSearch();
  };

  const handleReset = () => {
    setSelectedBuilding("");
    setSelectedRoom("");
    setSelectedCategory("");
    setSearchText("");
    setResults([]);
    setError("");
    setDisplayResults(false);
  };

  const runSearch = async () => {
    try {
      setLoading(true);
      setError("");

      const params = new URLSearchParams();
      if (selectedBuilding) params.set("building", selectedBuilding);
      if (selectedRoom) params.set("room", selectedRoom);
      if (selectedCategory) params.set("category", selectedCategory);
      if (searchText.trim()) params.set("query", searchText.trim());

      const url = `${API_BASE_URL}/public/products?${params.toString()}`;
      const res = await fetch(url);
      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to search products");
      }

      setResults(json.data || []);
      setDisplayResults(true);
    } catch (err) {
      setError(err.message || "Search failed");
      setResults([]);
      setDisplayResults(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <MainLayout>
      <div className="search-page">
        <div className="breadcrumb">
          <i className="fas fa-home" /> Home &gt; Search Items
        </div>

        <h2 className="page-title">
          <i className="fas fa-search" /> Advanced Search
        </h2>

        {error && (
          <div className="error-message" style={{ marginBottom: "12px" }}>
            {error}
          </div>
        )}

        <div className="search-filters-container">
          {/* Building Filter */}
          <div className="filter-row">
            <label htmlFor="building-select">
              <i className="fas fa-building" /> Building:
            </label>
            <select
              id="building-select"
              value={selectedBuilding}
              onChange={handleBuildingChange}
              className="filter-select"
            >
              <option value="">-- Select Building --</option>
              {buildings.map((building) => (
                <option key={building} value={building}>
                  {building}
                </option>
              ))}
            </select>
          </div>

          {/* Room Filter (shows when building is selected) */}
          {selectedBuilding && rooms.length > 0 && (
            <div className="filter-row">
              <label htmlFor="room-select">
                <i className="fas fa-door-open" /> Room:
              </label>
              <select
                id="room-select"
                value={selectedRoom}
                onChange={handleRoomChange}
                className="filter-select"
              >
                <option value="">-- All Rooms --</option>
                {rooms.map((room) => (
                  <option key={room} value={room}>
                    {room}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Category Filter */}
          <div className="filter-row">
            <label htmlFor="category-select">
              <i className="fas fa-tags" /> Category:
            </label>
            <select
              id="category-select"
              value={selectedCategory}
              onChange={handleCategoryChange}
              className="filter-select"
            >
              <option value="">-- All Categories --</option>
              {categories.map((cat) => (
                <option key={cat._id || cat.ID} value={cat._id || cat.ID}>
                  {cat.CategoryName}
                </option>
              ))}
            </select>
          </div>

          {/* Asset ID / Item Name Search */}
          <div className="filter-row">
            <label htmlFor="search-text">
              <i className="fas fa-barcode" /> Asset ID / Item Name:
            </label>
            <input
              type="text"
              id="search-text"
              value={searchText}
              onChange={handleSearchChange}
              className="filter-input"
              placeholder="Search by UID or Product Name..."
            />
          </div>

          {/* Action Buttons */}
          <div className="filter-actions">
            <button
              onClick={handleSearch}
              className="btn-primary"
              title={loading ? "Searching..." : "Search inventory"}
              disabled={loading || (!selectedBuilding && !selectedCategory && !searchText.trim() && !selectedRoom)}
            >
              <i className="fas fa-search" /> {loading ? "Searching..." : "Search"}
            </button>
            <button
              onClick={handleReset}
              className="btn-secondary"
            >
              <i className="fas fa-undo" /> Reset
            </button>
          </div>
        </div>

        {displayResults && (
          <>
            {results.length > 0 ? (
              <div className="search-results">
                <h3>
                  <i className="fas fa-list" /> Search Results ({results.length} items)
                </h3>
                <InventoryTable products={results} />
              </div>
            ) : (
              <div className="no-results">
                <i className="fas fa-inbox" />
                <p>No items found for the selected criteria.</p>
              </div>
            )}
          </>
        )}
      </div>
    </MainLayout>
  );
}
