import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../api/client';

export function useBootstrap() {
  return useQuery({
    queryKey: ['public', 'bootstrap'],
    queryFn: async () => {
      const { data } = await apiClient.get('/public/bootstrap');
      return data.data;
    },
    staleTime: 5 * 60 * 1000,
  });
}
