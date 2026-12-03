# Skill Combinada: Animações Frontend (3 Skills em um)

## Ordem de uso solicitada:

---

## 1. ui-styling

**Para quem**: Animações completas de interface  
**O que faz**: Cria interfaces bonitas e acessíveis com shadcn/ui + Tailwind CSS  
**Animações incluídas**: 
- Botões interativos (variantes: default, outline, ghost, destructive, link)
- Modais (Dialog)
- Menus (DropdownMenu)
- Notificações (toast.add / Toaster)
- Campos de formulário (Input, Textarea, Select, Checkbox, Switch, Label)
- Tabelas com padrões existentes
- Efeitos de hover, foco visível, loading states
- Temas escuros/dinâmicos

**Vantagem principal**: O código gerado é pure HTML/CSS/JS - funciona em qualquer stack (Node, Python, PHP, Java, etc.)  
**Padrões incluídos**: Responsividade mobile-first, acessibilidade (labels, aria-label, contraste), feedback ao usuário, tratamento de erro explícito

---

## 2. ui-ux-pro-max

**Para quem**: Design de interação e animações avançadas  
**O que faz**: Foca em interação, layout responsivo, typography, cores e micro-animações  
**Para animações mais trabalhadas**:
- Page transitions (transições de página)
- Scroll effects (efeitos quando scrolling)
- Micro-interações avançadas
- Animações de estado e feedback visual
- Layout responsivo com breakpoints (sm, md, lg)
- Sistema de cores e tipografia coordenados

**Vantagem**: Intelligence para design de interfaces - ajuda a definir o "como" e "quando" das animações, não só o "visual"

---

## 3. ui-visual-composition

**Para quem**: Definir a "alma visual" das animações  
**O que faz**: Hierarquia, spacing, typography, color, depth, imagery e visual states  
**Para estabelecer padrões consistentes**:
- Tokens de animação (duração, easing, delay)
- Sistemas de cores para animações
- Tipografia que funciona com animações
- Hierarquia visual que guia o olhar durante animações
- States consistentes (hover, active, disabled, focus)
- Depth e layering em animações

**Vantagem**: Garante que todas as animações do seu projeto sigam o mesmo "visual language", independentemente da linguagem backend

---

## Como usar essas 3 skills juntas:

### Workflow recomendado:

1. **Comece com ui-visual-composition** - Defina os tokens e padrões visuais
   - Estabeleça durações de animação (ex: 200ms para hover, 300ms para transitions)
   - Defina easings (ex: ease-out, cubic-bezier)
   - Crie cores de accent para estados animados

2. **Use ui-styling** - Implemente as animações concretas
   - Botões, inputs, modais com as animações definidas no passo 1
   - Padrões de loading, error states, success feedback
   - Componentes reutilizáveis para toda a aplicação

3. **Refine com ui-ux-pro-max** - Otimize as interações
   - Ajuste timing e rhythm das animações
   - Adicione page transitions entre rotas do Next.js
   - Melhore micro-interações baseadas no feedback de uso

### Código exemplo (Next.js/React com as três skills):

```tsx
import { Button } from "@/components/ui/button"
import { Toast } from "@/components/ui/toast"

// Usando tokens definidos via ui-visual-composition
const animationDuration = "200ms"
const easing = "cubic-bezier(0.4, 0, 0.2, 1)"

export function AnimatedButton({ children, variant = "default" }) {
  return (
    <Button
      variant={variant}
      className={`transition-all duration-200 ease-out hover:${variant === "default" ? "bg-primary" : "bg-primary/90"}`
    }
  )
}

// Usando toast (ui-styling) com animações consistentes
toast.add({
  title: "Sucesso!",
  description: "Sua alteração foi salva com animações consistentes",
  variant: "default",
})
```

### Benefícios de ter tudo em um só lugar:

✅ **Independência de linguagem** - As animações são CSS/JS, funcionam com qualquer backend  
✅ **Consistência visual** - Os 3 skills garantem que tudo funcione juntos  
✅ **Pronto para qualquer stack** - Node, Python, Ruby, Java, PHP, etc.  
✅ **Follows design system patterns** - Reutiliza tokens e componentes padrão  
✅ **Responsivo mobile-first** - Todos os breakpoints (sm, md, lg) contemplados  

---

*Documento gerado baseado na ordem: ui-styling → ui-ux-pro-max → ui-visual-composition*