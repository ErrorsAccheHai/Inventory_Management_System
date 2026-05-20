import React, { useState, useEffect } from 'react';
import ReactDOM from 'react-dom';
import '../../styles/ClassificationManager.css';

function getAuthHeaders() {
  const stored = localStorage.getItem('auth');
  if (stored) {
    try {
      const parsed = JSON.parse(stored);
      if (parsed?.token) {
        return {
          Authorization: `Bearer ${parsed.token}`,
          'Content-Type': 'application/json',
        };
      }
    } catch (_) {
      // no-op
    }
  }
  return { 'Content-Type': 'application/json' };
}

export default function ClassificationManager({ isOpen, onClose, onUpdate }) {
  const [activeTab, setActiveTab] = useState('categories');
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Form states
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newBrandName, setNewBrandName] = useState('');
  const [editingCategory, setEditingCategory] = useState(null);
  const [editingBrand, setEditingBrand] = useState(null);

  useEffect(() => {
    if (isOpen) {
      fetchClassifications();
      document.body.classList.add('modal-open');
    } else {
      document.body.classList.remove('modal-open');
    }
    return () => document.body.classList.remove('modal-open');
  }, [isOpen]);

  const fetchClassifications = async () => {
    setLoading(true);
    setError('');
    try {
      const [catRes, brandRes] = await Promise.all([
        fetch('http://localhost:3001/api/categories'),
        fetch('http://localhost:3001/api/brands')
      ]);

      const catData = await catRes.json();
      const brandData = await brandRes.json();

      if (catData.success) {
        setCategories(catData.data);
      }
      if (brandData.success) {
        setBrands(brandData.data);
      }
    } catch (err) {
      setError('Failed to fetch classifications');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // ========== CATEGORY OPERATIONS ==========
  const handleAddCategory = async (e) => {
    e.preventDefault();
    if (!newCategoryName.trim()) {
      setError('Category name is required');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const response = await fetch('http://localhost:3001/api/categories', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ CategoryName: newCategoryName.trim() })
      });

      const data = await response.json();

      if (data.success) {
        setSuccess('Category added successfully!');
        setNewCategoryName('');
        setCategories([...categories, data.data]);
        if (onUpdate) onUpdate();
      } else {
        setError(data.error || 'Failed to add category');
      }
    } catch (err) {
      setError('Error: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateCategory = async (e) => {
    e.preventDefault();
    if (!editingCategory.CategoryName.trim()) {
      setError('Category name is required');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const response = await fetch(`http://localhost:3001/api/categories/${editingCategory._id}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          CategoryName: editingCategory.CategoryName.trim(),
          Status: editingCategory.Status
        })
      });

      const data = await response.json();

      if (data.success) {
        setSuccess('Category updated successfully!');
        setCategories(categories.map(c => c._id === editingCategory._id ? data.data : c));
        setEditingCategory(null);
        if (onUpdate) onUpdate();
      } else {
        setError(data.error || 'Failed to update category');
      }
    } catch (err) {
      setError('Error: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteCategory = async (id) => {
    if (!window.confirm('Are you sure you want to delete this category?')) return;

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const response = await fetch(`http://localhost:3001/api/categories/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders()
      });

      const data = await response.json();

      if (data.success) {
        setSuccess('Category deleted successfully!');
        setCategories(categories.filter(c => c._id !== id));
        if (onUpdate) onUpdate();
      } else {
        setError(data.error || 'Failed to delete category');
      }
    } catch (err) {
      setError('Error: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  // ========== BRAND OPERATIONS ==========
  const handleAddBrand = async (e) => {
    e.preventDefault();
    if (!newBrandName.trim()) {
      setError('Brand name is required');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const response = await fetch('http://localhost:3001/api/brands', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ BrandName: newBrandName.trim() })
      });

      const data = await response.json();

      if (data.success) {
        setSuccess('Brand added successfully!');
        setNewBrandName('');
        setBrands([...brands, data.data]);
        if (onUpdate) onUpdate();
      } else {
        setError(data.error || 'Failed to add brand');
      }
    } catch (err) {
      setError('Error: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateBrand = async (e) => {
    e.preventDefault();
    if (!editingBrand.BrandName.trim()) {
      setError('Brand name is required');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const response = await fetch(`http://localhost:3001/api/brands/${editingBrand._id}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          BrandName: editingBrand.BrandName.trim(),
          Status: editingBrand.Status
        })
      });

      const data = await response.json();

      if (data.success) {
        setSuccess('Brand updated successfully!');
        setBrands(brands.map(b => b._id === editingBrand._id ? data.data : b));
        setEditingBrand(null);
        if (onUpdate) onUpdate();
      } else {
        setError(data.error || 'Failed to update brand');
      }
    } catch (err) {
      setError('Error: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteBrand = async (id) => {
    if (!window.confirm('Are you sure you want to delete this brand?')) return;

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const response = await fetch(`http://localhost:3001/api/brands/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders()
      });

      const data = await response.json();

      if (data.success) {
        setSuccess('Brand deleted successfully!');
        setBrands(brands.filter(b => b._id !== id));
        if (onUpdate) onUpdate();
      } else {
        setError(data.error || 'Failed to delete brand');
      }
    } catch (err) {
      setError('Error: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return ReactDOM.createPortal(
    <div className="classification-manager-overlay" onClick={onClose}>
      <div className="classification-manager-modal" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="modal-header">
          <h2><i className="fas fa-cogs" /> Manage Classifications</h2>
          <button className="close-btn" onClick={onClose}>
            <i className="fas fa-times" />
          </button>
        </div>

        {/* Alerts */}
        {error && (
          <div className="alert alert-error">
            <i className="fas fa-exclamation-circle" /> {error}
          </div>
        )}
        {success && (
          <div className="alert alert-success">
            <i className="fas fa-check-circle" /> {success}
          </div>
        )}

        {/* Tabs */}
        <div className="modal-tabs">
          <button
            className={`tab-btn ${activeTab === 'categories' ? 'active' : ''}`}
            onClick={() => setActiveTab('categories')}
          >
            <i className="fas fa-list" /> Categories ({categories.length})
          </button>
          <button
            className={`tab-btn ${activeTab === 'brands' ? 'active' : ''}`}
            onClick={() => setActiveTab('brands')}
          >
            <i className="fas fa-tag" /> Brands ({brands.length})
          </button>
        </div>

        {/* Content */}
        <div className="modal-content">
          {/* CATEGORIES TAB */}
          {activeTab === 'categories' && (
            <div className="tab-content">
              {!editingCategory ? (
                <>
                  {/* Add Category Form */}
                  <form onSubmit={handleAddCategory} className="add-form">
                    <div className="form-group">
                      <label>Add New Category</label>
                      <div className="input-group">
                        <input
                          type="text"
                          placeholder="Enter category name"
                          value={newCategoryName}
                          onChange={(e) => setNewCategoryName(e.target.value)}
                          disabled={loading}
                        />
                        <button type="submit" className="btn-add" disabled={loading}>
                          {loading ? <i className="fas fa-spinner fa-spin" /> : <i className="fas fa-plus" />}
                          Add
                        </button>
                      </div>
                    </div>
                  </form>

                  {/* Categories List */}
                  <div className="items-list">
                    <h4>Existing Categories</h4>
                    {categories.length === 0 ? (
                      <p className="empty-state">No categories yet. Add one to get started.</p>
                    ) : (
                      <div className="items-table">
                        {categories.map(category => (
                          <div key={category._id} className="item-row">
                            <div className="item-info">
                              <span className="item-name">{category.CategoryName}</span>
                              <span className={`status-badge ${category.Status === 1 ? 'active' : 'inactive'}`}>
                                {category.Status === 1 ? 'Active' : 'Inactive'}
                              </span>
                            </div>
                            <div className="item-actions">
                              <button
                                className="btn-edit"
                                onClick={() => setEditingCategory({ ...category })}
                                title="Edit category"
                              >
                                <i className="fas fa-edit" /> Edit
                              </button>
                              <button
                                className="btn-delete"
                                onClick={() => handleDeleteCategory(category._id)}
                                title="Delete category"
                              >
                                <i className="fas fa-trash" /> Delete
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  {/* Edit Category Form */}
                  <form onSubmit={handleUpdateCategory} className="edit-form">
                    <div className="form-group">
                      <label>Edit Category</label>
                      <input
                        type="text"
                        value={editingCategory.CategoryName}
                        onChange={(e) => setEditingCategory({ ...editingCategory, CategoryName: e.target.value })}
                        disabled={loading}
                      />
                    </div>
                    <div className="form-group">
                      <label>Status</label>
                      <select
                        value={editingCategory.Status}
                        onChange={(e) => setEditingCategory({ ...editingCategory, Status: parseInt(e.target.value) })}
                        disabled={loading}
                      >
                        <option value={1}>Active</option>
                        <option value={0}>Inactive</option>
                      </select>
                    </div>
                    <div className="form-actions">
                      <button type="submit" className="btn-update" disabled={loading}>
                        {loading ? <i className="fas fa-spinner fa-spin" /> : <i className="fas fa-check" />}
                        Update
                      </button>
                      <button
                        type="button"
                        className="btn-cancel"
                        onClick={() => setEditingCategory(null)}
                        disabled={loading}
                      >
                        <i className="fas fa-times" /> Cancel
                      </button>
                    </div>
                  </form>
                </>
              )}
            </div>
          )}

          {/* BRANDS TAB */}
          {activeTab === 'brands' && (
            <div className="tab-content">
              {!editingBrand ? (
                <>
                  {/* Add Brand Form */}
                  <form onSubmit={handleAddBrand} className="add-form">
                    <div className="form-group">
                      <label>Add New Brand</label>
                      <div className="input-group">
                        <input
                          type="text"
                          placeholder="Enter brand name"
                          value={newBrandName}
                          onChange={(e) => setNewBrandName(e.target.value)}
                          disabled={loading}
                        />
                        <button type="submit" className="btn-add" disabled={loading}>
                          {loading ? <i className="fas fa-spinner fa-spin" /> : <i className="fas fa-plus" />}
                          Add
                        </button>
                      </div>
                    </div>
                  </form>

                  {/* Brands List */}
                  <div className="items-list">
                    <h4>Existing Brands</h4>
                    {brands.length === 0 ? (
                      <p className="empty-state">No brands yet. Add one to get started.</p>
                    ) : (
                      <div className="items-table">
                        {brands.map(brand => (
                          <div key={brand._id} className="item-row">
                            <div className="item-info">
                              <span className="item-name">{brand.BrandName}</span>
                              <span className={`status-badge ${brand.Status === 1 ? 'active' : 'inactive'}`}>
                                {brand.Status === 1 ? 'Active' : 'Inactive'}
                              </span>
                            </div>
                            <div className="item-actions">
                              <button
                                className="btn-edit"
                                onClick={() => setEditingBrand({ ...brand })}
                                title="Edit brand"
                              >
                                <i className="fas fa-edit" /> Edit
                              </button>
                              <button
                                className="btn-delete"
                                onClick={() => handleDeleteBrand(brand._id)}
                                title="Delete brand"
                              >
                                <i className="fas fa-trash" /> Delete
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  {/* Edit Brand Form */}
                  <form onSubmit={handleUpdateBrand} className="edit-form">
                    <div className="form-group">
                      <label>Edit Brand</label>
                      <input
                        type="text"
                        value={editingBrand.BrandName}
                        onChange={(e) => setEditingBrand({ ...editingBrand, BrandName: e.target.value })}
                        disabled={loading}
                      />
                    </div>
                    <div className="form-group">
                      <label>Status</label>
                      <select
                        value={editingBrand.Status}
                        onChange={(e) => setEditingBrand({ ...editingBrand, Status: parseInt(e.target.value) })}
                        disabled={loading}
                      >
                        <option value={1}>Active</option>
                        <option value={0}>Inactive</option>
                      </select>
                    </div>
                    <div className="form-actions">
                      <button type="submit" className="btn-update" disabled={loading}>
                        {loading ? <i className="fas fa-spinner fa-spin" /> : <i className="fas fa-check" />}
                        Update
                      </button>
                      <button
                        type="button"
                        className="btn-cancel"
                        onClick={() => setEditingBrand(null)}
                        disabled={loading}
                      >
                        <i className="fas fa-times" /> Cancel
                      </button>
                    </div>
                  </form>
                </>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="modal-footer">
          <button className="btn-close-modal" onClick={onClose}>
            <i className="fas fa-times-circle" /> Close
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
