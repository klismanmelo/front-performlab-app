"use client"

import { useState } from "react"
import { DropletIcon, DumbbellIcon, EllipsisIcon, PencilIcon, PlayIcon, PlusIcon, SearchIcon, SlidersHorizontalIcon, ThermometerSunIcon, Trash2Icon } from "lucide-react"

import { ActionRow } from "@/components/app/action-row"
import { AthleteAvatar } from "@/components/app/athlete-avatar"
import { ChoiceButton } from "@/components/app/choice-button"
import { Disclosure } from "@/components/app/disclosure"
import { EmptyState } from "@/components/app/empty-state"
import { FilterChip } from "@/components/app/filter-chip"
import { FormField } from "@/components/app/form-field"
import { GoalProgress } from "@/components/app/goal-progress"
import { Notice } from "@/components/app/notice"
import { StatCard } from "@/components/app/stat-card"
import { RpeScale } from "@/components/treino/rpe-scale"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ButtonLink } from "@/components/ui/button-link"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Progress } from "@/components/ui/progress"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

function Specimen({ title, rule, children }: { title: string; rule: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle as="h3">{title}</CardTitle>
        <CardDescription>{rule}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">{children}</CardContent>
    </Card>
  )
}

const Row = ({ children }: { children: React.ReactNode }) => <div className="flex flex-wrap items-center gap-2">{children}</div>

/** Todos os componentes do Design System funcionando, com a regra de uso de cada um. */
export function ComponentGallery() {
  const [period, setPeriod] = useState("30")
  const [health, setHealth] = useState("ok")
  const [day, setDay] = useState("hoje")
  const [rpe, setRpe] = useState<number | null>(7)

  return (
    <div className="grid gap-3 md:gap-4 lg:grid-cols-2">
      <Specimen title="Botões" rule="Um principal por tela. Os outros são secundários, contornados ou só texto. Para ir a outra tela, ButtonLink.">
        <Row>
          <Button>
            <PlayIcon className="fill-current" /> Iniciar treino
          </Button>
          <Button variant="secondary">Check-in</Button>
          <Button variant="outline">Tenho jogo</Button>
          <Button variant="ghost">Cancelar</Button>
          <Button variant="destructive">Excluir</Button>
        </Row>
        <Row>
          <Button size="lg">Salvar treino</Button>
          <Button>Padrão</Button>
          <Button size="sm" variant="outline">Pequeno</Button>
          <Button disabled>Salvando…</Button>
          <Button size="icon" variant="ghost" aria-label="Editar">
            <PencilIcon />
          </Button>
          <ButtonLink href="/historico" variant="link" size="inline">
            Ver histórico
          </ButtonLink>
        </Row>
      </Specimen>

      <Specimen title="Campos" rule="Sempre com rótulo visível (FormField). O texto tem 16px no celular para o iPhone não dar zoom.">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="ds-peso" label="Peso (kg)">
            <Input id="ds-peso" inputMode="decimal" placeholder="78,4" />
          </FormField>
          <FormField id="ds-erro" label="Energia (1–5)" error="Use um número de 1 a 5.">
            <Input id="ds-erro" defaultValue="9" aria-invalid />
          </FormField>
          <FormField id="ds-pe" label="Pé dominante">
            <NativeSelect id="ds-pe" className="w-full">
              <NativeSelectOption>Direito</NativeSelectOption>
              <NativeSelectOption>Esquerdo</NativeSelectOption>
            </NativeSelect>
          </FormField>
          <FormField id="ds-busca" label="Buscar">
            <InputGroup>
              <InputGroupAddon>
                <SearchIcon />
              </InputGroupAddon>
              <InputGroupInput id="ds-busca" placeholder="Exercício" />
            </InputGroup>
          </FormField>
        </div>
        <FormField id="ds-notas" label="Notas">
          <Textarea id="ds-notas" placeholder="Como se sentiu, dores, ajustes de carga…" />
        </FormField>
      </Specimen>

      <Specimen title="Escolhas" rule="Poucas opções à vista. O verde-limão marca a escolhida; o tom de estado só entra quando a opção é um estado.">
        <ToggleGroup variant="segmented" spacing={1} aria-label="Período" value={[period]} onValueChange={([v]) => v && setPeriod(v)}>
          <ToggleGroupItem value="7">7 dias</ToggleGroupItem>
          <ToggleGroupItem value="30">30 dias</ToggleGroupItem>
          <ToggleGroupItem value="90">90 dias</ToggleGroupItem>
        </ToggleGroup>
        <Row>
          <FilterChip href="/design-system" active>
            Todos
          </FilterChip>
          <FilterChip href="/design-system" active={false}>
            Força
          </FilterChip>
          <FilterChip href="/design-system" active={false}>
            Futebol
          </FilterChip>
        </Row>
        <FormField label="Quando">
          <Row>
            {["hoje", "amanhã"].map((d) => (
              <ChoiceButton key={d} selected={day === d} onClick={() => setDay(d)}>
                {d === "hoje" ? "Hoje" : "Amanhã"}
              </ChoiceButton>
            ))}
          </Row>
        </FormField>
        <FormField label="Alguma dor?">
          <Row>
            <ChoiceButton tone="success" selected={health === "ok"} onClick={() => setHealth("ok")}>
              Nenhuma
            </ChoiceButton>
            <ChoiceButton tone="warning" selected={health === "leve"} onClick={() => setHealth("leve")}>
              Leve
            </ChoiceButton>
            <ChoiceButton tone="destructive" selected={health === "forte"} onClick={() => setHealth("forte")}>
              Forte
            </ChoiceButton>
          </Row>
        </FormField>
        <RpeScale value={rpe} onChange={setRpe} />
      </Specimen>

      <Specimen title="Avisos" rule="Notice explica algo na tela. O aviso flutuante confirma uma ação e some. Cada tom traz seu ícone.">
        <Notice>O cadastro de novas contas ainda está fechado.</Notice>
        <Notice tone="info">Meta de água maior hoje: jogo às 20h.</Notice>
        <Notice tone="success">Strava conectado.</Notice>
        <Notice tone="warning">Você dormiu menos de 6 horas nas últimas duas noites.</Notice>
        <Notice tone="destructive">E-mail ou senha incorretos.</Notice>
        <Row>
          <Button
            variant="outline"
            onClick={() => toast.add({ title: "Check-in salvo", description: "A prontidão do Painel foi atualizada.", type: "success" })}
          >
            Aviso de sucesso
          </Button>
          <Button
            variant="outline"
            onClick={() => toast.add({ title: "Não foi possível salvar", description: "Verifique a internet e tente de novo.", type: "error" })}
          >
            Aviso de erro
          </Button>
        </Row>
      </Specimen>

      <Specimen title="Progresso e metas" rule="A barra tem a cor do assunto. Quando a meta é batida, tudo vira sucesso, com ícone e texto.">
        <GoalProgress value="1,6" goal="2,5 L" pct={64} reached={false} status="Faltam 900 mL" tone="water" label="Exemplo de meta de água" />
        <GoalProgress value="95" goal="90 min" pct={100} reached status="" tone="recovery" label="Exemplo de meta de recuperação" />
        <Progress value={40} aria-label="Exemplo de barra padrão" />
      </Specimen>

      <Specimen title="Números" rule="StatCard mostra um número por cartão: rótulo, valor, unidade e o que mudou.">
        <div className="grid grid-cols-2 gap-3">
          <StatCard label="Volume na semana" value="12.480" unit="kg" hint="8% a mais" trend="up" />
          <StatCard label="FC de repouso" value="52" unit="bpm" hint="Média de 7 dias" />
        </div>
      </Specimen>

      <Specimen title="Selos" rule="Uma ou duas palavras sobre o item ao lado. Não é botão.">
        <Row>
          <Badge>Novo</Badge>
          <Badge variant="secondary">Halteres</Badge>
          <Badge variant="outline">Não conectado</Badge>
          <Badge variant="success">Conectado</Badge>
          <Badge variant="warning">Pausado</Badge>
          <Badge variant="destructive">Sem permissão</Badge>
          <Badge variant="info">Estimado</Badge>
          <Badge variant="water">
            <DropletIcon /> Agora
          </Badge>
        </Row>
      </Specimen>

      <Specimen title="Janelas, menus e dicas" rule="Janela para decidir ou preencher algo curto; menu para ações do item; dica só repete o nome de um ícone.">
        <Row>
          <Dialog>
            <DialogTrigger render={<Button variant="outline" />}>Abrir janela</DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Editar perfil</DialogTitle>
                <DialogDescription>O título diz a tarefa. Fecha no X, no Esc ou tocando fora.</DialogDescription>
              </DialogHeader>
              <Button>Salvar</Button>
            </DialogContent>
          </Dialog>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" size="icon" aria-label="Mais ações" />}>
              <EllipsisIcon />
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-48">
              <DropdownMenuItem>
                <PencilIcon /> Editar
              </DropdownMenuItem>
              <DropdownMenuItem variant="destructive">
                <Trash2Icon /> Remover
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Tooltip>
            <TooltipTrigger render={<Button variant="outline" size="icon" aria-label="Adicionar" />}>
              <PlusIcon />
            </TooltipTrigger>
            <TooltipContent>Adicionar</TooltipContent>
          </Tooltip>
        </Row>
      </Specimen>

      <Specimen title="Abas e conteúdo que abre" rule="Abas trocam a visão do mesmo assunto. Disclosure guarda o detalhe até a pessoa pedir.">
        <Tabs defaultValue="semana">
          <TabsList className="w-full">
            <TabsTrigger value="semana">Semana</TabsTrigger>
            <TabsTrigger value="mes">Mês</TabsTrigger>
          </TabsList>
          <TabsContent value="semana">Quatro treinos na semana.</TabsContent>
          <TabsContent value="mes">Quinze treinos no mês.</TabsContent>
        </Tabs>
        <Disclosure
          label={
            <>
              <SlidersHorizontalIcon className="size-4" /> Período e origem
            </>
          }
          summaryClassName="w-fit"
        >
          <p className="text-sm text-muted-foreground">Os filtros menos usados ficam aqui.</p>
        </Disclosure>
      </Specimen>

      <Specimen title="Linhas e atleta" rule="ActionRow é a linha inteira que se toca: título, detalhe e o que acontece. As iniciais do atleta são iguais no menu, no topo e no perfil.">
        <ActionRow
          variant="dashed"
          icon={ThermometerSunIcon}
          title="Ajustar a meta pelo calor da sua cidade"
          detail="Em dia quente, a meta sobe de 250 a 750 mL"
          trailing={<span className="font-medium text-primary">Escolher</span>}
        />
        <ActionRow title="Pelada de quinta" detail="Futebol · 18/12 às 20:05 · 74 min" />
        <Row>
          <AthleteAvatar initials="PA" />
          <AthleteAvatar initials="PA" size="lg" />
        </Row>
      </Specimen>

      <Specimen title="Vazio e carregando" rule="O vazio diz o que fazer. O esqueleto tem o formato do que vai chegar.">
        <EmptyState
          icon={DumbbellIcon}
          title="Nenhum treino ainda"
          action={
            <ButtonLink href="/treino" variant="outline">
              Registrar treino
            </ButtonLink>
          }
        >
          Registre o primeiro para ver sua evolução.
        </EmptyState>
        <div className="flex flex-col gap-2" aria-hidden>
          <Skeleton className="h-6 w-1/2" />
          <Skeleton className="h-16" />
        </div>
      </Specimen>
    </div>
  )
}
