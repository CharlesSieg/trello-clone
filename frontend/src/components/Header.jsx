import React from 'react';
import { Link, useNavigate } from 'react-router-dom';

export default function Header({ darkMode, setDarkMode, onSearchClick }) {
  const navigate = useNavigate();

  return (
    <header className="header">
      <Link to="/" className="header-logo">
        <span>&#9635;</span> Kanban
      </Link>

      <div className="header-spacer" />

      <button
        className="header-btn header-search-btn"
        onClick={onSearchClick}
      >
        &#128269; Search
        <span className="shortcut">/</span>
      </button>

      <button
        className="header-btn"
        onClick={() => setDarkMode(!darkMode)}
        title="Toggle dark mode"
        data-testid="dark-mode-toggle"
      >
        {darkMode ? '\u2600' : '\u263E'}
      </button>

      <button
        className="header-btn"
        onClick={() => navigate('/')}
        title="Home"
      >
        &#8962;
      </button>
    </header>
  );
}
