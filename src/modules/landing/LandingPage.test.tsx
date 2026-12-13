import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LandingPage } from './LandingPage';
import { AuthProvider } from '../auth/AuthContext';

describe('LandingPage', () => {
  it('renders hero heading', () => {
    render(
      <AuthProvider>
        <MemoryRouter>
          <LandingPage />
        </MemoryRouter>
      </AuthProvider>
    );
    expect(
      screen.getByText('One place for every rent you manage.')
    ).toBeInTheDocument();
  });
});
