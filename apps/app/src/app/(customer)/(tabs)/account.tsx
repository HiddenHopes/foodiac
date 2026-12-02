import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/stores/auth';
import { useDeliveryLocation } from '@/stores/location';
import { Button, Card, Container, Divider } from '@/components/ui';
import { Pelican } from '@/components/Pelican';
import { API_URL } from '@/config';
import { colors, font, space } from '@/theme';

export default function Account() {
  const insets = useSafeAreaInsets();
  const { user, signOut } = useAuth();
  const address = useDeliveryLocation((s) => s.address);

  return (
    <ScrollView contentContainerStyle={{ padding: space.lg, paddingTop: insets.top + space.lg, paddingBottom: 40 }}>
      <Container style={{ gap: space.lg }}>
        <View style={{ alignItems: 'center', gap: space.sm }}>
          <Pelican size={100} waving />
          <Text style={font.h2}>{user ? user.name : 'Hello, stranger'}</Text>
          {user && <Text style={font.small}>{user.email}</Text>}
        </View>

        {!user ? (
          <View style={{ gap: space.sm }}>
            <Button title="Sign in" onPress={() => router.push('/login')} />
            <Button title="Create account" variant="secondary" onPress={() => router.push('/register')} />
          </View>
        ) : (
          <Card style={{ gap: 2 }}>
            <Item icon="call" label="Phone" value={user.phone ?? 'Not set'} />
            <Divider />
            <Item icon="location" label="Delivery address" value={address?.line ?? 'Not set'} onPress={() => router.push('/address')} />
            <Divider />
            <Item icon="receipt" label="Orders" value="History & live tracking" onPress={() => router.navigate('/orders')} />
          </Card>
        )}

        <Card style={{ gap: space.sm }}>
          <Text style={font.h3}>About Foodiac</Text>
          <Text style={font.small}>
            Maps © OpenStreetMap contributors · Tiles by OpenFreeMap · Routing by OSRM · Search by Photon & Nominatim.
          </Text>
          <Text style={font.tiny}>API: {API_URL}</Text>
        </Card>

        {user && <Button title="Sign out" variant="danger" onPress={() => void signOut()} />}
      </Container>
    </ScrollView>
  );
}

function Item({
  icon,
  label,
  value,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  onPress?: () => void;
}) {
  return (
    <Pressable style={styles.item} onPress={onPress} disabled={!onPress}>
      <Ionicons name={icon} size={20} color={colors.beak} />
      <View style={{ flex: 1 }}>
        <Text style={font.small}>{label}</Text>
        <Text style={[font.body, { fontWeight: '600' }]} numberOfLines={1}>
          {value}
        </Text>
      </View>
      {onPress && <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 4 },
});
