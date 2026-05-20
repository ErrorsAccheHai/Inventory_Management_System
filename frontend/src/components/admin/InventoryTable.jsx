import React, { useMemo } from "react";
import { aggregateProducts } from "../../utils/inventoryData";

export default function InventoryTable({ products }) {
  // Aggregate products by name, model, and room
  const aggregatedProducts = useMemo(() => {
    return aggregateProducts(products);
  }, [products]);

  return (
    <table className="data-table">
      <thead>
        <tr>
          <th>Item Name</th>
          <th>Room</th>
          <th>Brand</th>
          <th>Quantity</th>
          <th>Status</th>
          <th>Remarks</th>
        </tr>
      </thead>
      <tbody>
        {aggregatedProducts.map((p, index) => {
          const remarks = p.Remarks || "";
          const isNotWorking = remarks.toLowerCase().includes("not working");
          const quantity = p.Stock || p.Quantity || 0;
          
          return (
            <tr 
              key={`${p.ProductName}-${p.Room}-${index}`}
            >
              <td>
                <strong>{p.ProductName}</strong>
                <div style={{ fontSize: "0.9em", color: "#666" }}>
                  Model: {p.Model || "N/A"}
                </div>
              </td>
              <td>
                <strong>{p.Room}</strong>
              </td>
              <td>{p.BrandName || "NA"}</td>
              <td>{quantity}</td>
              <td className={isNotWorking ? "status-not-working" : "status-available"}>
                Active
              </td>
              <td style={{ fontSize: "0.85em" }}>{remarks || "--"}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
