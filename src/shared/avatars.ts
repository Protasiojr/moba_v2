export const AVATARS={
 'animal-dog':'Cachorro','animal-cat':'Gato','animal-fox':'Raposa','animal-bunny':'Coelho',
 'animal-panda':'Panda','animal-tiger':'Tigre','animal-lion':'Leão','animal-penguin':'Pinguim',
 'animal-beaver':'Castor','animal-bee':'Abelha','animal-caterpillar':'Lagarta','animal-chick':'Pintinho',
 'animal-cow':'Vaca','animal-crab':'Caranguejo','animal-deer':'Cervo','animal-elephant':'Elefante',
 'animal-fish':'Peixe','animal-giraffe':'Girafa','animal-hog':'Javali','animal-koala':'Coala',
 'animal-monkey':'Macaco','animal-parrot':'Papagaio','animal-pig':'Porco','animal-polar':'Urso polar',
 'robot-v1':'Robô V1','robot-blue-v2':'Robô Azul V2','robot-black':'Robô Preto','robot-red':'Robô Vermelho','robot-yellow':'Robô Amarelo','robot-green':'Robô Verde'
} as const;
export type AvatarId=keyof typeof AVATARS;
export const DEFAULT_AVATAR:AvatarId='animal-dog';
export const avatarIds=Object.keys(AVATARS) as AvatarId[];
export function resolveAvatar(value:unknown):AvatarId{
 return typeof value==='string'&&Object.hasOwn(AVATARS,value)?value as AvatarId:DEFAULT_AVATAR;
}
export const avatarPreview=(id:AvatarId)=>`/assets/avatars/${id}.png`;
