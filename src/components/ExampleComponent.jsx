/**
 * Example component showing best practices
 * This file demonstrates the recommended structure for React components
 */

import { useState, useEffect } from 'react'
import './ExampleComponent.css'

/**
 * ExampleComponent
 *
 * Props:
 * - title: Component title
 * - onAction: Callback when action is triggered
 */
function ExampleComponent({ title = 'Example', onAction }) {
  // State management
  const [isActive, setIsActive] = useState(false)
  const [data, setData] = useState(null)

  // Effects
  useEffect(() => {
    // Component setup
    const fetchData = async () => {
      // Simulate data fetching
      console.log('Fetching data...')
    }

    fetchData()

    // Cleanup
    return () => {
      console.log('Component cleanup')
    }
  }, [])

  // Event handlers
  const handleClick = () => {
    setIsActive(!isActive)
    onAction?.({
      type: 'toggle',
      value: !isActive
    })
  }

  // Render
  return (
    <div className="example-component">
      <h2 className="example-component__title">{title}</h2>
      <p className="example-component__text">
        This is an example component structure following best practices.
      </p>
      <button
        className={`example-component__button ${isActive ? 'example-component__button--active' : ''}`}
        onClick={handleClick}
        aria-label="Toggle button"
      >
        {isActive ? 'Active' : 'Inactive'}
      </button>
    </div>
  )
}

export default ExampleComponent
