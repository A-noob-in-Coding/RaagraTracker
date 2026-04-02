import { RefreshCw } from 'lucide-react';
import FadeContent from '../components/ui/FadeContent';

export default function SyncGCRPage() {
  return (
    <div className="max-w-2xl mx-auto mt-12 space-y-6">
      <FadeContent blur={true} duration={0.6} yOffset={20}>
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-bold tracking-tight">Sync with Google Classroom</h1>
          <p className="text-muted-foreground text-lg">
            Connect your Google account to automatically import your assignments and deadlines.
          </p>
        </div>
      </FadeContent>
      
      <FadeContent blur={false} duration={0.6} delay={0.2} yOffset={30}>
        <div className="rounded-xl border bg-card text-card-foreground shadow-sm p-8 text-center space-y-6">
          <div className="flex justify-center">
            <div className="w-16 h-16 rounded-full bg-secondary/50 flex items-center justify-center text-primary">
              <RefreshCw className="w-8 h-8" />
            </div>
          </div>
          <div>
            <h3 className="text-xl font-semibold mb-2">Not Connected</h3>
            <p className="text-sm text-muted-foreground mb-6">
              You are currently not connected to any Google Classroom account.
            </p>
            <button className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-8 py-2">
              Connect Google Account
            </button>
          </div>
        </div>
      </FadeContent>
    </div>
  );
}
