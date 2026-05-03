import type { Meta, StoryObj } from "@storybook/react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "./card";
import { Button } from "./button";
import { Badge } from "./badge";

const meta: Meta<typeof Card> = {
  title: "UI/Card",
  component: Card,
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof Card>;

export const Simple: Story = {
  render: () => (
    <Card className="w-80">
      <CardHeader>
        <CardTitle>Motor Fiscal v11</CardTitle>
        <CardDescription>Cálculo de ICMS com suporte a PRODEPE</CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-sm">Processando 1.234 documentos fiscais do cliente.</p>
      </CardContent>
    </Card>
  ),
};

export const WithAction: Story = {
  render: () => (
    <Card className="w-80">
      <CardHeader>
        <CardTitle>Certificado A1</CardTitle>
        <CardDescription>Válido até 31/12/2025</CardDescription>
      </CardHeader>
      <CardContent>
        <Badge variant="success">Operante</Badge>
      </CardContent>
      <CardFooter>
        <Button variant="outline" size="sm">Substituir Certificado</Button>
      </CardFooter>
    </Card>
  ),
};

export const Small: Story = {
  render: () => (
    <Card size="sm" className="w-72">
      <CardHeader>
        <CardTitle>Documentos</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-display font-bold">1.234</p>
        <p className="text-sm text-muted-foreground">+12% vs. mês anterior</p>
      </CardContent>
    </Card>
  ),
};
