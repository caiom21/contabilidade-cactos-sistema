import type { Meta, StoryObj } from "@storybook/react";
import { Badge } from "./badge";

const meta: Meta<typeof Badge> = {
  title: "UI/Badge",
  component: Badge,
  tags: ["autodocs"],
  argTypes: {
    variant: {
      control: "select",
      options: ["default", "secondary", "destructive", "outline", "success", "warning", "error", "info"],
    },
  },
};

export default meta;
type Story = StoryObj<typeof Badge>;

export const Default: Story = {
  args: { children: "Padrão" },
};

export const AllVariants: Story = {
  render: () => (
    <div className="flex flex-wrap gap-3">
      <Badge variant="default">Default</Badge>
      <Badge variant="secondary">Secondary</Badge>
      <Badge variant="outline">Outline</Badge>
      <Badge variant="success">Conforme</Badge>
      <Badge variant="warning">Atenção</Badge>
      <Badge variant="error">Divergente</Badge>
      <Badge variant="info">Processando</Badge>
      <Badge variant="destructive">Erro Crítico</Badge>
    </div>
  ),
};

/** Badges no contexto de auditoria fiscal */
export const FiscalContext: Story = {
  render: () => (
    <div className="space-y-2">
      <div className="flex gap-2 items-center">
        <Badge variant="success">Conforme</Badge>
        <span className="text-sm text-muted-foreground">ICMS calculado = XML</span>
      </div>
      <div className="flex gap-2 items-center">
        <Badge variant="error">Divergente</Badge>
        <span className="text-sm text-muted-foreground">Diferença {'>'} R$ 50,00</span>
      </div>
      <div className="flex gap-2 items-center">
        <Badge variant="warning">Revisão</Badge>
        <span className="text-sm text-muted-foreground">Oportunidade de recuperação</span>
      </div>
      <div className="flex gap-2 items-center">
        <Badge variant="info">Auditando</Badge>
        <span className="text-sm text-muted-foreground">Engine processando...</span>
      </div>
    </div>
  ),
};
