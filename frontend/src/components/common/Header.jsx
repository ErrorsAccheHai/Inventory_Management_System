<header className="header">
  <div className="header-left">
    <h1>
      <img
        src="/logo.png"
        alt="University of Hyderabad"
        className="header-logo"
      />
      SCIS Inventory Management System
    </h1>

    <p>
      University of Hyderabad - School of Computer &amp; Information Sciences
    </p>
  </div>

  {user && (
    <div className="header-user">
      <span>
        Logged in as: <strong>{user.username}</strong> ({roleLabel})
      </span>

      {user.username?.toLowerCase() !== "admin" && (
        <Link
          to="/home"
          className="header-inventory-btn"
        >
          <i className="fas fa-boxes"></i> My Inventory
        </Link>
      )}
    </div>
  )}
</header>