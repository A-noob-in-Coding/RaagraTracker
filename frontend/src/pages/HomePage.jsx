import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { BookOpen, LogOut } from 'lucide-react'

export default function HomePage() {
  const navigate = useNavigate()

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center p-6 text-center space-y-6">
      <div className="flex items-center justify-center h-16 w-16 rounded-2xl bg-secondary/15 text-secondary mb-4">
        <BookOpen className="h-8 w-8" />
      </div>
      
      <h1 className="text-4xl font-bold tracking-tight">Welcome to Raagra Tracker</h1>
      
      <p className="text-lg text-muted-foreground max-w-md mx-auto">
        You've successfully authenticated. This is the placeholder for the main application dashboard.
      </p>

      <Button onClick={() => navigate('/login')} variant="outline" className="mt-8">
        <LogOut className="mr-2 h-4 w-4" />
        Log out
      </Button>
    </div>
  )
}
