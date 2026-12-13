import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { Proofs } from './components/Proofs';
import { VerifyGuide } from './components/VerifyGuide';

export function ProofsPage() {
  return (
    <>
      <Header page="proofs" />
      <main class="below-header">
        <Proofs />
        <VerifyGuide />
      </main>
      <Footer />
    </>
  );
}
