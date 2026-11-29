import React from "react";
import { RotateCw } from "lucide-react";

const Header = ({
  title = "Dashboard",
  subtitle = "Welcome to your learning portal",
  showRefresh = true,
  onRefresh,
  actions = null,
}) => {
  const handleRefresh = () => {
    if (onRefresh) {
      onRefresh();
    } else {
      window.location.reload();
    }
  };

  return (
    <div className="page-header-container">
      <div className="page-header-top-row">
        <div className="page-header-title-box">
          <div className="page-header-title-with-refresh">
            <h1 className="page-header-title">{title}</h1>
            {showRefresh && (
              <button
                type="button"
                className="btn-header-refresh"
                onClick={handleRefresh}
                title="Refresh Page"
                aria-label="Refresh Page"
              >
                <RotateCw size={15} />
              </button>
            )}
          </div>
          {subtitle && <p className="page-header-subtitle">{subtitle}</p>}
        </div>
        {actions && <div className="page-header-actions">{actions}</div>}
      </div>
    </div>
  );
};

export default Header;
