import React, { useState, useEffect } from "react";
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

export default function AssetRegistrationPage() {
  const [formData, setFormData] = useState({
    building: "",
    room: "",
    uid: "",
    name: "",
    category: "",
    subcategory: "",
    brand: "",
    model: "",
    stock: 1,
    price: 0,
    remarks: "",
  });

  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });

  useEffect(() => {
    fetchCategories();
    fetchBrands();
  }, []);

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

  const fetchBrands = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/brands`);
      const json = await res.json();
      if (json.success) {
        setBrands(json.data);
      }
    } catch (error) {
      console.error("Error fetching brands:", error);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage({ type: "", text: "" });

    try {
      const res = await fetch(`${API_BASE_URL}/products`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify(formData),
      });

      const json = await res.json();

      if (json.success) {
        setMessage({ type: "success", text: "Asset registered successfully!" });
        // Reset form
        setFormData({
          building: "",
          room: "",
          uid: "",
          name: "",
          category: "",
          subcategory: "",
          brand: "",
          model: "",
          stock: 1,
          price: 0,
          remarks: "",
        });
      } else {
        setMessage({ type: "error", text: json.error || "Failed to register asset" });
      }
    } catch (error) {
      console.error("Error registering asset:", error);
      setMessage({ type: "error", text: "Network error. Please try again." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <MainLayout>
      <div className="asset-registration-page">
        <div className="breadcrumb">
          <i className="fas fa-home" /> Home &gt; Asset Registration
        </div>

        <h2 className="page-title">
          <i className="fas fa-plus-circle" /> Register New Asset
        </h2>

        {message.text && (
          <div className={`alert alert-${message.type}`}>
            {message.text}
          </div>
        )}

        <form onSubmit={handleSubmit} className="asset-form">
          <div className="form-section">
            <h3>Location Information</h3>
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="building">
                  Building <span className="required">*</span>
                </label>
                <input
                  type="text"
                  id="building"
                  name="building"
                  value={formData.building}
                  onChange={handleChange}
                  required
                  placeholder="e.g., School Building"
                />
              </div>
              <div className="form-group">
                <label htmlFor="room">
                  Room <span className="required">*</span>
                </label>
                <input
                  type="text"
                  id="room"
                  name="room"
                  value={formData.room}
                  onChange={handleChange}
                  required
                  placeholder="e.g., S-101"
                />
              </div>
            </div>
          </div>

          <div className="form-section">
            <h3>Asset Details</h3>
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="uid">
                  UID <span className="required">*</span>
                </label>
                <input
                  type="text"
                  id="uid"
                  name="uid"
                  value={formData.uid}
                  onChange={handleChange}
                  required
                  placeholder="Unique Identifier"
                />
              </div>
              <div className="form-group">
                <label htmlFor="name">
                  Product Name <span className="required">*</span>
                </label>
                <input
                  type="text"
                  id="name"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  required
                  placeholder="e.g., Dell Laptop"
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="category">Category</label>
                <select
                  id="category"
                  name="category"
                  value={formData.category}
                  onChange={handleChange}
                >
                  <option value="">-- Select Category --</option>
                  {categories.map((cat) => (
                    <option key={cat.ID} value={cat.ID}>
                      {cat.CategoryName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="brand">Brand</label>
                <select
                  id="brand"
                  name="brand"
                  value={formData.brand}
                  onChange={handleChange}
                >
                  <option value="">-- Select Brand --</option>
                  {brands.map((brand) => (
                    <option key={brand.ID} value={brand.BrandName}>
                      {brand.BrandName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="model">Model Number</label>
                <input
                  type="text"
                  id="model"
                  name="model"
                  value={formData.model}
                  onChange={handleChange}
                  placeholder="Model/Serial Number"
                />
              </div>
              <div className="form-group">
                <label htmlFor="stock">Stock Quantity</label>
                <input
                  type="number"
                  id="stock"
                  name="stock"
                  value={formData.stock}
                  onChange={handleChange}
                  min="1"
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
                  value={formData.price}
                  onChange={handleChange}
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                />
              </div>
              <div className="form-group">
                <label htmlFor="remarks">Remarks</label>
                <input
                  type="text"
                  id="remarks"
                  name="remarks"
                  value={formData.remarks}
                  onChange={handleChange}
                  placeholder="Additional notes"
                />
              </div>
            </div>
          </div>

          <div className="form-actions">
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? (
                <>
                  <i className="fas fa-spinner fa-spin" /> Registering...
                </>
              ) : (
                <>
                  <i className="fas fa-save" /> Register Asset
                </>
              )}
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() =>
                setFormData({
                  building: "",
                  room: "",
                  uid: "",
                  name: "",
                  category: "",
                  subcategory: "",
                  brand: "",
                  model: "",
                  stock: 1,
                  price: 0,
                  remarks: "",
                })
              }
            >
              <i className="fas fa-redo" /> Reset Form
            </button>
          </div>
        </form>
      </div>
    </MainLayout>
  );
}
