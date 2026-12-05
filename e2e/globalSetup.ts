import { execSync } from 'node:child_process';

// The tests load the built extension, so build it for both browsers first.
export default function globalSetup(): void {
  execSync('npm run build', { stdio: 'inherit' });
  execSync('npm run build:firefox', { stdio: 'inherit' });
}
