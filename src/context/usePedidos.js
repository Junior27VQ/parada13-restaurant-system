import { useContext } from 'react';
import { PedidosContext } from './pedidos-context';

export const usePedidos = () => useContext(PedidosContext);
