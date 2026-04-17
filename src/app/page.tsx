"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useTheme } from "next-themes"
import { Moon, Sun, CheckCircle } from "lucide-react"

export default function Home() {
  const { setTheme, theme } = useTheme()

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8 bg-background text-foreground transition-colors">
      <div className="absolute top-4 right-4">
        <Button 
          variant="outline" 
          size="icon"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        >
          <Sun className="h-[1.2rem] w-[1.2rem] rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
          <Moon className="absolute h-[1.2rem] w-[1.2rem] rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
          <span className="sr-only">Toggle theme</span>
        </Button>
      </div>

      <div className="max-w-md w-full space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-4xl font-bold tracking-tight">Contabilidade Cactos</h1>
          <p className="text-muted-foreground">Sistema de Gestão Documental & Contábil Integrado</p>
        </div>

        <Card className="border-accent/40 shadow-lg shadow-accent/5 dark:shadow-accent/10">
          <CardHeader>
            <CardTitle>Design System V3.0</CardTitle>
            <CardDescription>Validação visual da conversão para Tailwind V4</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Input com focus highlight</label>
              <Input placeholder="Digite o CNPJ..." className="focus-visible:ring-accent interactive" />
            </div>
            
            <div className="pt-4 flex gap-4 w-full">
              <Button className="w-full interactive shadow-lg shadow-accent/20 hover:shadow-accent/40 bg-accent text-[#1A1A1A] hover:bg-accent-dim">
                <CheckCircle className="mr-2 h-4 w-4" /> Validar
              </Button>
              <Button variant="secondary" className="w-full interactive">
                Cancelar
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  )
}
