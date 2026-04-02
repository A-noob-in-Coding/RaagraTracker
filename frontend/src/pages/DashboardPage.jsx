import FadeContent from '../components/ui/FadeContent';

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <FadeContent blur={true} duration={0.8} yOffset={20}>
        <div className="flex justify-between items-center">
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        </div>
      </FadeContent>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {/* Placeholder for animated content/Progress */}
        <FadeContent blur={false} duration={0.8} delay={0.2} yOffset={30} className="lg:col-span-2">
          <div className="rounded-xl border bg-card text-card-foreground shadow-sm p-6 h-full">
            <div className="flex flex-col space-y-1.5">
              <h3 className="font-semibold leading-none tracking-tight">Study Progress</h3>
              <p className="text-sm text-muted-foreground">Your weekly completion rate.</p>
            </div>
            <div className="p-6 pt-4 h-[200px] flex items-center justify-center text-muted-foreground border-2 border-dashed rounded-md mt-4 transition-colors hover:border-primary hover:text-primary">
              [Chart Placeholder - ReactBits Integration goes here]
            </div>
          </div>
        </FadeContent>

        {/* Placeholder for pending tasks */}
        <FadeContent blur={false} duration={0.8} delay={0.4} yOffset={30}>
          <div className="rounded-xl border bg-card text-card-foreground shadow-sm p-6 h-full">
            <div className="flex flex-col space-y-1.5 border-b pb-4">
              <h3 className="font-semibold leading-none tracking-tight">Pending Tasks</h3>
            </div>
            <div className="pt-4 space-y-4">
              <div className="text-sm text-muted-foreground bg-muted p-4 rounded-md text-center">
                No pending tasks for today.
              </div>
            </div>
          </div>
        </FadeContent>
      </div>
    </div>
  );
}
