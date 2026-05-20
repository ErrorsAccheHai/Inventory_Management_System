import React, { useState, useMemo } from "react";
import { useInventory } from "../context/InventoryContext";
import MainLayout from "../components/layouts/MainLayout";
import { API_BASE_URL } from "../utils/constants";

function getAuthHeaders() {
  const stored = localStorage.getItem("auth");
  if (stored) {
    try {
      const parsed = JSON.parse(stored);
      if (parsed?.token) {
        return {
          Authorization: `Bearer ${parsed.token}`,
          "Content-Type": "application/json",
        };
      }
    } catch (_) {
      // no-op
    }
  }
  return { "Content-Type": "application/json" };
}

export default function StockUpdatePage() {
  const { products, loading, error } = useInventory();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [updateData, setUpdateData] = useState({
    name: "",
    brand: "",
    model: "",
    stock: 0,
    price: 0,
    remarks: "",
  });
  const [updating, setUpdating] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });

  const filteredProducts = useMemo(() => {
    if (!searchTerm) return [];
    const term = searchTerm.toLowerCase();
    return products.filter((p) =>
      [p.UID, p.ProductName, p.Room, p.Building, p.BrandName]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(term)
    );
  }, [products, searchTerm]);

  const handleSelectProduct = (product) => {
    setSelectedProduct(product);
    setUpdateData({
      name: product.ProductName || "",
      brand: product.BrandName || "",
      model: product.ModelNumber || "",
      stock: product.Stock || 0,
      price: product.Price || 0,
      remarks: product.Remarks || "",
    });
    setMessage({ type: "", text: "" });
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setUpdateData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!selectedProduct) return;

    setUpdating(true);
    setMessage({ type: "", text: "" });

    try {
      const res = await fetch(`${API_BASE_URL}/products/${selectedProduct.ID}`, {
        method: "PUT",
        headers: getAuthHeaders(),
        body: JSON.stringify(updateData),
      });

      const json = await res.json();

      if (json.success) {
        setMessage({ type: "success", text: "Stock updated successfully!" });
        // Refresh the page after 2 seconds
        setTimeout(() => {
          window.location.reload();
        }, 2000);
      } else {
        setMessage({ type: "error", text: json.error || "Failed to update stock" });
      }
    } catch (error) {
      console.error("Error updating stock:", error);
      setMessage({ type: "error", text: "Network error. Please try again." });
    } finally {
      setUpdating(false);
    }
  };

  if (loading) return <MainLayout><div>Loading...</div></MainLayout>;
  if (error) return <MainLayout><div>{error}</div></MainLayout>;

  return (
    <MainLayout>
      <div className="stock-update-page">
        <div className="breadcrumb">
          <i className="fas fa-home" /> Home &gt; Stock Update
        </div>

        <h2 className="page-title">
          <i className="fas fa-edit" /> Update Stock Information
        </h2>

        {message.text && (
          <div className={`alert alert-${message.type}`}>
            {message.text}
          </div>
        )}

        <div className="search-section">
          <h3>
            <i className="fas fa-search" /> Search Product
          </h3>
          <input
            type="text"
            className="search-input"
            placeholder="Search by UID, Product Name, Room, Building, or Brand..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />

          {filteredProducts.length > 0 && (
            <div className="search-results-list">
              <h4>Search Results ({filteredProducts.length})</h4>
              <div className="product-list">
                {filteredProducts.slice(0, 10).map((product) => (
                  <div
                    key={product.ID}
                    className={`product-item ${
                      selectedProduct?.ID === product.ID ? "selected" : ""
                    }`}
                    onClick={() => handleSelectProduct(product)}
                  >
                    <div className="product-info">
                      <strong>{product.ProductName}</strong>
                      <span className="product-meta">
                        UID: {product.UID} | Room: {product.Room} | Building:{" "}
                        {product.Building}
                      </span>
                      <span className="product-meta">
                        Stock: {product.Stock} | Price: ${product.Price}
                      </span>
                    </div>
                    <i className="fas fa-chevron-right" />
                  </div>
                ))}
                {filteredProducts.length > 10 && (
                  <p className="more-results">
                    +{filteredProducts.length - 10} more results. Refine your search.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {selectedProduct && (
          <div className="update-section">
            <h3>
              <i className="fas fa-edit" /> Update Product: {selectedProduct.ProductName}
            </h3>
            <div className="product-details">
              <p>
                <strong>UID:</strong> {selectedProduct.UID}
              </p>
              <p>
                <strong>Location:</strong> {selectedProduct.Building} - {selectedProduct.Room}
              </p>
            </div>

            <form onSubmit={handleUpdate} className="update-form">
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="name">Product Name</label>
                  <input
                    type="text"
                    id="name"
                    name="name"
                    value={updateData.name}
                    onChange={handleChange}
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="brand">Brand</label>
                  <input
                    type="text"
                    id="brand"
                    name="brand"
                    value={updateData.brand}
                    onChange={handleChange}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="model">Model Number</label>
                  <input
                    type="text"
                    id="model"
                    name="model"
                    value={updateData.model}
                    onChange={handleChange}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="stock">Stock Quantity</label>
                  <input
                    type="number"
                    id="stock"
                    name="stock"
                    value={updateData.stock}
                    onChange={handleChange}
                    min="0"
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="price">Price</label>
                  <input
                    type="number"
                    id="price"
                    name="price"
                    value={updateData.price}
                    onChange={handleChange}
                    min="0"
                    step="0.01"
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="remarks">Remarks</label>
                  <input
                    type="text"
                    id="remarks"
                    name="remarks"
                    value={updateData.remarks}
                    onChange={handleChange}
                  />
                </div>
              </div>

              <div className="form-actions">
                <button type="submit" className="btn-primary" disabled={updating}>
                  {updating ? (
                    <>
                      <i className="fas fa-spinner fa-spin" /> Updating...
                    </>
                  ) : (
                    <>
                      <i className="fas fa-save" /> Update Stock
                    </>
                  )}
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setSelectedProduct(null);
                    setSearchTerm("");
                    setMessage({ type: "", text: "" });
                  }}
                >
                  <i className="fas fa-times" /> Cancel
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </MainLayout>
  );
}
